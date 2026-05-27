import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { APP_FILTER, APP_INTERCEPTOR } from "@nestjs/core";
import { GraphQLModule } from "@nestjs/graphql";
import { ApolloDriver, ApolloDriverConfig } from "@nestjs/apollo";
import { join } from "path";
import { ServeStaticModule } from "@nestjs/serve-static";

import { AuthModule } from "./auth/auth.module";
import { BookingsModule } from "./bookings/bookings.module";
import { AppConfigModule } from "./config/config.module";
import { DriversModule } from "./drivers/drivers.module";
import { HealthModule } from "./health/health.module";
import { PricingModule } from "./pricing/pricing.module";
import { PrismaModule } from "./prisma/prisma.module";
import { PubSubModule } from "./pubsub/pubsub.module";
import { UsersModule } from "./users/users.module";
import { RealtimeModule } from "./realtime/realtime.module";
import { VehiclesModule } from "./vehicles/vehicles.module";
import { AllExceptionsFilter } from "./common/filters/gql-exception.filter";
import { LoggingInterceptor } from "./common/interceptors/logging.interceptor";

@Module({
  imports: [
    AppConfigModule,
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        autoSchemaFile: join(process.cwd(), "src/schema.gql"),
        sortSchema: true,
        playground: config.get<string>("app.nodeEnv") !== "production",
        introspection: config.get<string>("app.nodeEnv") !== "production",
        subscriptions: {
          "graphql-ws": {
            path: "/graphql",
          },
        },
        context: ({ req, res, extra }: { req?: unknown; res?: unknown; extra?: { request?: unknown } }) => ({
          req: req ?? extra?.request,
          res,
        }),
        formatError: (error) => ({
          message: error.message || "Internal server error",
          extensions: {
            code: error.extensions?.code ?? "INTERNAL_SERVER_ERROR",
            field: error.extensions?.field,
          },
        }),
      }),
    }),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), "uploads"),
      serveRoot: "/uploads",
    }),
    PrismaModule,
    PubSubModule,
    AuthModule,
    UsersModule,
    BookingsModule,
    DriversModule,
    PricingModule,
    VehiclesModule,
    RealtimeModule,
    HealthModule
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
  ],
})
export class AppModule {}
