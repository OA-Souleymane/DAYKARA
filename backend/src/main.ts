import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";

import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const isProduction = process.env.NODE_ENV === "production";

  app.enableCors({
    origin: isProduction
      ? [
          "https://admin.daykara.ml",
          "https://daykara.ml",
          "https://www.daykara.ml",
        ]
      : true,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const host = isProduction ? "127.0.0.1" : "0.0.0.0";

  await app.listen(3000, host);

  console.log(`Backend DAYKARA lancé sur ${host}:3000`);
}

void bootstrap();
