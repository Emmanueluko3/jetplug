import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { mkdirSync } from "fs";
import { join } from "path";
import { AppModule } from "./app.module";
import { json, urlencoded } from "express";

async function bootstrap() {
  mkdirSync(join(process.cwd(), "uploads", "profiles"), { recursive: true });

  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const config = app.get(ConfigService);
  const corsOrigins = config.get<string[]>("app.corsOrigins") ?? [];

  app.enableCors({
    origin: corsOrigins.length ? corsOrigins : true,
    credentials: true,
  });

  app.use(json({ limit: '50mb' }));
  app.use(urlencoded({ extended: true, limit: '50mb' }));

  app.setGlobalPrefix("api");
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidUnknownValues: false,
    }),
  );

  await app.listen(config.getOrThrow<number>("app.port"));
}

void bootstrap();
