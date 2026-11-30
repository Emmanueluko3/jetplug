import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { MulterModule } from "@nestjs/platform-express";
import { PassportModule } from "@nestjs/passport";
import { UsersModule } from "../users/users.module";
import { PrismaModule } from "../prisma/prisma.module";
import { AuthService } from "./auth.service";
import { AuthResolver } from "./auth.resolver";
import { JwtStrategy } from "./jwt.strategy";
import { SmsService } from "./sms.service";
import { join } from "path";
import { SignOptions } from "jsonwebtoken";

@Module({
  imports: [
    UsersModule,
    PrismaModule,
    PassportModule,
    MulterModule.register({
      dest: join(process.cwd(), "uploads", "profiles"),
    }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("auth.jwtSecret"),
        signOptions: {
          expiresIn: config.getOrThrow<string>("auth.accessTokenTtl") as SignOptions["expiresIn"],
        },
      }),
    }),
  ],
  providers: [AuthService, AuthResolver, JwtStrategy, SmsService],
  exports: [AuthService],
})
export class AuthModule {}
