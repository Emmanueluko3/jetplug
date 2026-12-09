import { Args, Context, Mutation, Query, Resolver } from "@nestjs/graphql";
import { UseGuards } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { AuthService, ClientLoginContext } from "./auth.service";
import { UsersService } from "../users/users.service";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { PasswordResetRequestDto, VerifyResetCodeDto, ResetPasswordDto } from "./dto/password-reset.dto";
import { AuthResponse } from "./auth.entity";
import { User } from "../users/user.entity";
import { GqlAuthGuard } from "./gql-auth.guard";
import { CurrentUser } from "./current-user.decorator";
import { AuthUser } from "@jetplug/types";

const REFRESH_COOKIE_NAME = "jetplug_refresh";
const REFRESH_COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

interface GqlRequestContext {
  req?: {
    headers?: Record<string, string | string[] | undefined>;
    ip?: string;
    cookies?: Record<string, string | undefined>;
  };
  res?: {
    cookie?: (name: string, value: string, options: Record<string, unknown>) => void;
    clearCookie?: (name: string, options: Record<string, unknown>) => void;
  };
}

@Resolver()
export class AuthResolver {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
  ) {}

  @Mutation(() => AuthResponse)
  async register(@Args("input") dto: RegisterDto, @Context() ctx?: GqlRequestContext) {
    const result = await this.auth.register(dto, this.extractClientContext(ctx));
    this.setRefreshCookie(ctx, result.refresh);
    return result;
  }

  @Mutation(() => AuthResponse)
  async login(@Args("input") dto: LoginDto, @Context() ctx?: GqlRequestContext) {
    const result = await this.auth.login(dto, this.extractClientContext(ctx, dto.clientKey));
    this.setRefreshCookie(ctx, result.refresh);
    return result;
  }

  @Mutation(() => Boolean)
  sendOtp(@Args("phone") phone: string) {
    return this.auth.sendOtp(phone);
  }

  @Mutation(() => AuthResponse)
  async verifyOtp(
    @Args("phone") phone: string,
    @Args("code") code: string,
    @Context() ctx?: GqlRequestContext,
  ) {
    const result = await this.auth.verifyOtp(phone, code);
    this.setRefreshCookie(ctx, result.refresh);
    return result;
  }

  @Mutation(() => AuthResponse)
  async refreshToken(
    @Args("token", { nullable: true }) token?: string,
    @Context() ctx?: GqlRequestContext,
  ) {
    const refreshToken = token ?? this.extractRefreshCookie(ctx);
    const result = await this.auth.refreshToken(refreshToken ?? "");
    this.setRefreshCookie(ctx, result.refresh);
    return result;
  }

  @Mutation(() => Boolean)
  async logout(@Context() ctx?: GqlRequestContext) {
    const refreshToken = this.extractRefreshCookie(ctx);
    const authPayload = this.extractBearerPayload(ctx);

    await this.auth.logout({
      userId: authPayload?.sub,
      clientId: authPayload?.clientId,
      refreshToken,
    });
    this.clearRefreshCookie(ctx);
    return true;
  }

  @Mutation(() => String)
  async requestPasswordReset(@Args("input") dto: PasswordResetRequestDto) {
    const result = await this.auth.requestPasswordReset(dto.email);
    return result.message;
  }

  @Mutation(() => String)
  async verifyResetCode(@Args("input") dto: VerifyResetCodeDto) {
    const result = await this.auth.verifyResetCode(dto.email, dto.code);
    return result.message;
  }

  @Mutation(() => String)
  async resetPassword(@Args("input") dto: ResetPasswordDto) {
    const result = await this.auth.resetPassword(dto.email, dto.code, dto.password);
    return result.detail;
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => User)
  me(@CurrentUser() payload: AuthUser) {
    // Fetch the full database record so all fields — including role — are populated.
    // This prevents the `is_superuser` resolver from receiving a bare JWT payload object.
    return this.users.findById(payload.id);
  }

  private getCookieOptions() {
    const isProduction = this.config.get<string>("app.nodeEnv") === "production";
    return {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      path: "/graphql",
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    };
  }

  private setRefreshCookie(ctx: GqlRequestContext | undefined, token: string) {
    if (ctx?.res?.cookie && token) {
      ctx.res.cookie(REFRESH_COOKIE_NAME, token, this.getCookieOptions());
    }
  }

  private clearRefreshCookie(ctx: GqlRequestContext | undefined) {
    if (ctx?.res?.clearCookie) {
      const { maxAge: _maxAge, ...clearOpts } = this.getCookieOptions();
      ctx.res.clearCookie(REFRESH_COOKIE_NAME, clearOpts);
    }
  }

  private extractRefreshCookie(ctx?: GqlRequestContext): string | undefined {
    const parsedCookie = ctx?.req?.cookies?.[REFRESH_COOKIE_NAME];
    if (parsedCookie) {
      return parsedCookie;
    }

    const rawCookieHeader = ctx?.req?.headers?.cookie;
    const cookieHeader = Array.isArray(rawCookieHeader) ? rawCookieHeader.join("; ") : rawCookieHeader;
    if (!cookieHeader) {
      return undefined;
    }

    for (const part of cookieHeader.split(";")) {
      const [rawName, ...rest] = part.trim().split("=");
      if (rawName === REFRESH_COOKIE_NAME) {
        return decodeURIComponent(rest.join("="));
      }
    }

    return undefined;
  }

  private extractBearerPayload(ctx?: GqlRequestContext): { sub?: string; clientId?: string } | undefined {
    const rawAuth = ctx?.req?.headers?.authorization;
    const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
    if (!authHeader?.startsWith("Bearer ")) {
      return undefined;
    }

    try {
      const token = authHeader.slice("Bearer ".length).trim();
      return this.jwt.verify<{ sub?: string; clientId?: string }>(token, {
        secret: this.config.getOrThrow<string>("auth.jwtSecret"),
      });
    } catch {
      return undefined;
    }
  }

  private extractClientContext(ctx?: GqlRequestContext, explicitClientKey?: string): ClientLoginContext {
    const headers = ctx?.req?.headers ?? {};
    const rawClientKey = headers["x-client-key"];
    const headerClientKey = Array.isArray(rawClientKey) ? rawClientKey[0] : rawClientKey;
    const rawUserAgent = headers["user-agent"];
    const userAgent = Array.isArray(rawUserAgent) ? rawUserAgent[0] : rawUserAgent;

    return {
      clientKey: explicitClientKey ?? headerClientKey ?? "web",
      userAgent,
      ipAddress: ctx?.req?.ip,
    };
  }
}
