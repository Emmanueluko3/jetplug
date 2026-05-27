import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";

@Injectable()
export class WsJwtGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const client = context.switchToWs().getClient<{ handshake?: { auth?: { token?: string }; headers?: Record<string, string> }; user?: unknown }>();
    const authHeader = client.handshake?.headers?.authorization;
    const token = client.handshake?.auth?.token ?? authHeader?.replace(/^Bearer\s+/i, "");

    if (!token) {
      throw new UnauthorizedException("Missing websocket authentication token");
    }

    client.user = this.jwt.verify(token, {
      secret: this.config.getOrThrow<string>("auth.jwtSecret"),
    });

    return true;
  }
}
