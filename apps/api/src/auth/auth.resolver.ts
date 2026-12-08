import { Args, Context, Mutation, Query, Resolver } from "@nestjs/graphql";
import { UseGuards } from "@nestjs/common";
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

interface GqlRequestContext {
  req?: {
    headers?: Record<string, string | string[] | undefined>;
    ip?: string;
  };
}

@Resolver()
export class AuthResolver {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  @Mutation(() => AuthResponse)
  register(@Args("input") dto: RegisterDto, @Context() ctx?: GqlRequestContext) {
    return this.auth.register(dto, this.extractClientContext(ctx));
  }

  @Mutation(() => AuthResponse)
  login(@Args("input") dto: LoginDto, @Context() ctx?: GqlRequestContext) {
    return this.auth.login(dto, this.extractClientContext(ctx, dto.clientKey));
  }

  @Mutation(() => Boolean)
  sendOtp(@Args("phone") phone: string) {
    return this.auth.sendOtp(phone);
  }

  @Mutation(() => AuthResponse)
  verifyOtp(
    @Args("phone") phone: string,
    @Args("code") code: string,
  ) {
    return this.auth.verifyOtp(phone, code);
  }

  @Mutation(() => AuthResponse)
  refreshToken(@Args("token") token: string) {
    return this.auth.refreshToken(token);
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
