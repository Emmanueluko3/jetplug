import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { SignOptions } from "jsonwebtoken";
import * as bcrypt from "bcryptjs";
import { UsersService } from "../users/users.service";
import { PrismaService } from "../prisma/prisma.service";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { randomInt } from "crypto";
import { saveBase64Image } from "../common/utils/base64-upload.util";
import { SmsService } from "./sms.service";

const OTP_EXPIRY_MINUTES = 10;
const OTP_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const OTP_RATE_LIMIT_MAX = 3;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly users: UsersService,
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly sms: SmsService,
  ) {}

  // ─── GraphQL Mutations ────────────────────────────────────────────────────

  async register(dto: RegisterDto) {
    const existing = await this.users.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException("Email already exists");
    }
    const passwordHash = await bcrypt.hash(dto.password, 12);
    
    let profileImage = null;
    if (dto.profileImageBase64) {
      profileImage = saveBase64Image(dto.profileImageBase64, "uploads/profiles");
    }

    const { profileImageBase64, password, ...restDto } = dto;
    const user = await this.users.create({ 
      ...restDto, 
      passwordHash, 
      role: "USER" 
    });

    if (profileImage) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { profileImage },
      });
    }

    return this.issueTokens(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmail(dto.email);
    if (!user?.passwordHash || !(await bcrypt.compare(user.passwordHash, user.passwordHash))) {
      throw new UnauthorizedException("Invalid email or password");
    }
    return this.issueTokens(user);
  }

  async sendOtp(phone: string) {
    const normalizedPhone = this.normalizePhone(phone);
    const since = new Date(Date.now() - OTP_RATE_LIMIT_WINDOW_MS);
    const recentOtpCount = await this.prisma.otpCode.count({
      where: {
        phone: normalizedPhone,
        createdAt: { gte: since },
      },
    });

    if (recentOtpCount >= OTP_RATE_LIMIT_MAX) {
      throw new HttpException("Too many OTP requests. Please try again later.", HttpStatus.TOO_MANY_REQUESTS);
    }

    await this.prisma.otpCode.updateMany({
      where: {
        phone: normalizedPhone,
        used: false,
        expiresAt: { gt: new Date() },
      },
      data: { used: true },
    });

    const code = randomInt(100000, 999999).toString();
    const codeHash = await bcrypt.hash(code, 12);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await this.prisma.otpCode.create({
      data: {
        phone: normalizedPhone,
        code: codeHash,
        expiresAt,
      },
    });

    await this.sms.sendOtp(normalizedPhone, code);
    return true;
  }

  async verifyOtp(phone: string, code: string) {
    const normalizedPhone = this.normalizePhone(phone);
    const otp = await this.prisma.otpCode.findFirst({
      where: {
        phone: normalizedPhone,
        used: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otp || !(await bcrypt.compare(code, otp.code))) {
      throw new BadRequestException("Invalid or expired OTP code");
    }

    const existingUser = await this.users.findByPhone(normalizedPhone);
    const user = existingUser
      ? await this.users.markPhoneVerified(existingUser.id, normalizedPhone)
      : await this.users.createPhoneCustomer(normalizedPhone);

    await this.prisma.otpCode.update({
      where: { id: otp.id },
      data: { used: true },
    });

    return this.issueTokens(user);
  }

  async refreshToken(token: string) {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(token, {
        secret: this.config.getOrThrow<string>("auth.jwtRefreshSecret"),
      });
      const user = await this.users.findById(payload.sub);

      if (!user?.isActive) {
        throw new UnauthorizedException("Invalid refresh token");
      }

      return this.issueTokens(user);
    } catch {
      throw new UnauthorizedException("Invalid refresh token");
    }
  }

  // ─── Password Reset (GraphQL) ─────────────────────────────────────────────────

  /** Step 1 – generate a 6-digit OTP and store it (expires in 15 min) */
  async requestPasswordReset(email: string) {
    const user = await this.users.findByEmail(email);
    if (!user) {
      // Return success regardless to prevent user enumeration attacks
      return { message: "If that email is registered, an OTP has been sent." };
    }

    // Invalidate any existing OTPs for this email
    await this.prisma.otp.deleteMany({ where: { email } });

    const code = randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await this.prisma.otp.create({ data: { email, code, expiresAt } });

    this.logger.warn("Password reset OTP generated without an email provider configured");

    return { message: "If that email is registered, an OTP has been sent." };
  }

  /** Step 2 – verify the OTP code */
  async verifyResetCode(email: string, code: string) {
    const otp = await this.prisma.otp.findFirst({
      where: { email, code },
      orderBy: { createdAt: "desc" },
    });

    if (!otp) {
      throw new BadRequestException("Invalid or expired OTP code");
    }

    if (otp.expiresAt < new Date()) {
      await this.prisma.otp.delete({ where: { id: otp.id } });
      throw new BadRequestException("OTP code has expired. Please request a new one.");
    }

    return { message: "OTP verified successfully. You may now reset your password." };
  }

  /** Step 3 – set the new password (re-validates OTP) */
  async resetPassword(email: string, code: string, newPassword: string) {
    const otp = await this.prisma.otp.findFirst({
      where: { email, code },
      orderBy: { createdAt: "desc" },
    });

    if (!otp || otp.expiresAt < new Date()) {
      throw new BadRequestException("Invalid or expired OTP code. Please start the reset process again.");
    }

    const user = await this.users.findByEmail(email);
    if (!user) {
      throw new NotFoundException("User not found");
    }

    if (newPassword.length < 6) {
      throw new BadRequestException("Password must be at least 6 characters");
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    // Invalidate OTP after successful use
    await this.prisma.otp.deleteMany({ where: { email } });

    return { detail: "Password has been reset successfully. You can now log in with your new password." };
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private issueTokens(user: { id: string; email?: string | null; phone?: string | null; role: string; [key: string]: any }) {
    const payload = { sub: user.id, email: user.email, phone: user.phone, role: user.role };
    const access = this.jwt.sign(payload, {
      secret: this.config.getOrThrow<string>("auth.jwtSecret"),
      expiresIn: this.config.getOrThrow<string>("auth.accessTokenTtl") as SignOptions["expiresIn"],
    });
    const refresh = this.jwt.sign(payload, {
      secret: this.config.getOrThrow<string>("auth.jwtRefreshSecret"),
      expiresIn: this.config.getOrThrow<string>("auth.refreshTokenTtl") as SignOptions["expiresIn"],
    });

    const userWithSuperuser = {
      ...user,
      is_superuser: user.role === "ADMIN",
    };

    return {
      user: userWithSuperuser,
      access,
      refresh,
      accessToken: access? "":access,
      refreshToken: refresh,
    };
  }

  private normalizePhone(phone: string): string {
    return phone.replace(/\s+/g, "");
  }
}
