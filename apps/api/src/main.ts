import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { assertSecretsConfigured } from './common/config/secrets';

async function bootstrap() {
  process.env.TZ = process.env.TZ || 'Asia/Ho_Chi_Minh';
  assertSecretsConfigured();
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.enableCors({
    origin: (process.env.CORS_ORIGIN || 'http://localhost:3000').split(','),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Light Human LMS API')
    .setDescription('API hệ thống LMS nội bộ Light Human')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const doc = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, doc);

  const port = Number(process.env.API_PORT) || 4000;
  await app.listen(port);
  console.log(`Light Human LMS API running on http://localhost:${port}/api`);
}

bootstrap();
