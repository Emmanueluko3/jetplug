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
import { createHash, randomInt, randomUUID, timingSafeEqual } from "crypto";
import { saveBase64Image } from "../common/utils/base64-upload.util";
import { SmsService } from "./sms.service";

export interface ClientLoginContext {
  clientKey?: string;
  userAgent?: string;
  ipAddress?: string;
}

const OTP_EXPIRY_MINUTES = 10;
const OTP_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const OTP_RATE_LIMIT_MAX = 3;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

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

  async register(dto: RegisterDto, clientContext?: ClientLoginContext) {
    const normalizedEmail = this.users.normalizeEmail(dto.email);
    const existing = await this.users.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictException("Email already exists");
    }
    const passwordHash = await bcrypt.hash(dto.password, 12);

    let profileImage: string | null = null;
    if (dto.profileImageBase64) {
      profileImage = saveBase64Image(dto.profileImageBase64, "uploads/profiles");
    }

    const { profileImageBase64, password, ...restDto } = dto;
    const clientKey = clientContext?.clientKey ?? "web";

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          ...restDto,
          email: normalizedEmail,
          passwordHash,
          role: "USER",
          ...(profileImage ? { profileImage } : {}),
        },
      });

      return this.upsertClientAndSession(tx, user, {
        clientKey,
        clientEmail: normalizedEmail,
        clientContext,
      });
    });
  }

  async login(dto: LoginDto, clientContext?: ClientLoginContext) {
    const clientKey = clientContext?.clientKey ?? dto.clientKey ?? "web";
    const clientWithUser = await this.users.findAuthUserWithClient(dto.email, clientKey);
    const user = clientWithUser?.user;

    if (
      !clientWithUser ||
      !user?.isActive ||
      !user.passwordHash ||
      !(await bcrypt.compare(dto.password, user.passwordHash))
    ) {
      throw new UnauthorizedException("Invalid email or password");
    }

    const tokens = this.issueTokens(user, { clientId: clientWithUser.id });
    const refreshTokenHash = this.hashToken(tokens.refresh);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    const session = await this.prisma.authSession.upsert({
      where: {
        userId_clientId: {
          userId: user.id,
          clientId: clientWithUser.id,
        },
      },
      update: {
        sessionToken: randomUUID(),
        refreshTokenHash,
        userAgent: clientContext?.userAgent,
        ipAddress: clientContext?.ipAddress,
        expiresAt,
        revokedAt: null,
      },
      create: {
        userId: user.id,
        clientId: clientWithUser.id,
        sessionToken: randomUUID(),
        refreshTokenHash,
        userAgent: clientContext?.userAgent,
        ipAddress: clientContext?.ipAddress,
        expiresAt,
      },
    });

    return {
      ...tokens,
      clientId: clientWithUser.id,
      sessionId: session.id,
      client: clientWithUser,
    };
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
    if (!token) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; clientId?: string }>(token, {
        secret: this.config.getOrThrow<string>("auth.jwtRefreshSecret"),
      });

      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({ where: { id: payload.sub } });
        if (!user?.isActive) {
          throw new UnauthorizedException("Invalid refresh token");
        }

        if (!payload.clientId) {
          return this.issueTokens(user);
        }

        const now = new Date();
        const activeSession = await tx.authSession.findFirst({
          where: {
            userId: user.id,
            clientId: payload.clientId,
            revokedAt: null,
            expiresAt: { gt: now },
          },
        });

        const incomingHash = this.hashToken(token);
        if (!activeSession || !this.verifyTokenHash(incomingHash, activeSession.refreshTokenHash)) {
          throw new UnauthorizedException("Invalid refresh token");
        }

        const tokens = this.issueTokens(user, {
          clientId: payload.clientId,
          sessionId: activeSession.id,
        });
        const nextHash = this.hashToken(tokens.refresh);
        const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

        const rotated = await tx.authSession.updateMany({
          where: {
            id: activeSession.id,
            refreshTokenHash: incomingHash,
            revokedAt: null,
          },
          data: {
            sessionToken: randomUUID(),
            refreshTokenHash: nextHash,
            expiresAt,
          },
        });

        if (rotated.count !== 1) {
          throw new UnauthorizedException("Invalid refresh token");
        }

        await tx.client.update({
          where: { id: payload.clientId },
          data: { lastLoginAt: now },
        });

        return {
          ...tokens,
          clientId: payload.clientId,
          sessionId: activeSession.id,
        };
      });
    } catch {
      throw new UnauthorizedException("Invalid refresh token");
    }
  }

  async logout(params: { userId?: string; clientId?: string; refreshToken?: string }) {
    const now = new Date();

    if (params.userId && params.clientId) {
      await this.prisma.authSession.updateMany({
        where: {
          userId: params.userId,
          clientId: params.clientId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });
      return true;
    }

    if (params.refreshToken) {
      const tokenHash = this.hashToken(params.refreshToken);
      await this.prisma.authSession.updateMany({
        where: {
          refreshTokenHash: tokenHash,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });
      return true;
    }

    if (params.userId) {
      await this.prisma.authSession.updateMany({
        where: {
          userId: params.userId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });
    }

    return true;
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

  private async upsertClientAndSession(
    tx: Parameters<Parameters<PrismaService["$transaction"]>[0]>[0],
    user: { id: string; email?: string | null; phone?: string | null; role: string; [key: string]: unknown },
    options: {
      clientKey: string;
      clientEmail: string;
      clientContext?: ClientLoginContext;
    },
  ) {
    const now = new Date();
    const client = await tx.client.upsert({
      where: {
        userId_clientKey: {
          userId: user.id,
          clientKey: options.clientKey,
        },
      },
      update: {
        clientEmail: options.clientEmail,
        isActive: true,
        lastLoginAt: now,
      },
      create: {
        userId: user.id,
        clientKey: options.clientKey,
        clientEmail: options.clientEmail,
        name: `${options.clientKey} client`,
        isActive: true,
        lastLoginAt: now,
      },
    });

    const tokens = this.issueTokens(user, { clientId: client.id });
    const refreshTokenHash = this.hashToken(tokens.refresh);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    const session = await tx.authSession.upsert({
      where: {
        userId_clientId: {
          userId: user.id,
          clientId: client.id,
        },
      },
      update: {
        sessionToken: randomUUID(),
        refreshTokenHash,
        userAgent: options.clientContext?.userAgent,
        ipAddress: options.clientContext?.ipAddress,
        expiresAt,
        revokedAt: null,
      },
      create: {
        userId: user.id,
        clientId: client.id,
        sessionToken: randomUUID(),
        refreshTokenHash,
        userAgent: options.clientContext?.userAgent,
        ipAddress: options.clientContext?.ipAddress,
        expiresAt,
      },
    });

    return {
      ...tokens,
      clientId: client.id,
      sessionId: session.id,
      client,
    };
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private verifyTokenHash(incomingHash: string, storedHash: string): boolean {
    const incomingBuf = Buffer.from(incomingHash, "utf8");
    const storedBuf = Buffer.from(storedHash, "utf8");
    return incomingBuf.length === storedBuf.length && timingSafeEqual(incomingBuf, storedBuf);
  }

  private issueTokens(
    user: { id: string; email?: string | null; phone?: string | null; role: string; [key: string]: unknown },
    sessionMeta?: { clientId?: string; sessionId?: string },
  ) {
    const basePayload = {
      sub: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
      clientId: sessionMeta?.clientId,
    };
    const access = this.jwt.sign(basePayload, {
      secret: this.config.getOrThrow<string>("auth.jwtSecret"),
      expiresIn: this.config.getOrThrow<string>("auth.accessTokenTtl") as SignOptions["expiresIn"],
    });
    const refresh = this.jwt.sign(
      { ...basePayload, jti: randomUUID() },
      {
        secret: this.config.getOrThrow<string>("auth.jwtRefreshSecret"),
        expiresIn: this.config.getOrThrow<string>("auth.refreshTokenTtl") as SignOptions["expiresIn"],
      },
    );

    const userWithSuperuser = {
      ...user,
      is_superuser: user.role === "ADMIN",
    };

    return {
      user: userWithSuperuser,
      access,
      refresh,
      accessToken: access,
      refreshToken: refresh,
      clientId: sessionMeta?.clientId,
      sessionId: sessionMeta?.sessionId,
    };
  }

  private normalizePhone(phone: string): string {
    return phone.replace(/\s+/g, "");
  }
}
