import { BadRequestException, Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { assertSecretsConfigured } from './common/config/secrets';
import { DatabaseExceptionFilter } from './common/filters/database-exception.filter';
import { requestLogger } from './common/middleware/request-logger';
import { NullBytePipe } from './common/pipes/null-byte.pipe';
import {
  validationDetails,
  validationMessages,
} from './common/validation/messages';

async function bootstrap() {
  process.env.TZ = process.env.TZ || 'Asia/Ho_Chi_Minh';
  assertSecretsConfigured();
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  const defaultCorsOrigins =
    process.env.NODE_ENV === 'production'
      ? ['https://lms-light-human.vercel.app']
      : ['http://localhost:3000', 'https://lms-light-human.vercel.app'];
  const corsOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const allowedOrigins =
    corsOrigins.length > 0 ? corsOrigins : defaultCorsOrigins;
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });
  // After CORS, which answers the browser's preflight requests itself
  app.use(requestLogger);

  const validationLogger = new Logger('Validation');
  app.useGlobalFilters(new DatabaseExceptionFilter(app.getHttpAdapter()));
  app.useGlobalPipes(
    new NullBytePipe(),
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
      exceptionFactory: (errors) => {
        validationLogger.warn(validationDetails(errors));
        return new BadRequestException(validationMessages(errors));
      },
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

  const port = Number(process.env.PORT || process.env.API_PORT) || 4000;
  await app.listen(port);
  const baseUrl = (
    process.env.API_PUBLIC_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    (process.env.NODE_ENV === 'production'
      ? 'https://lms-lighthuman-api.onrender.com'
      : `http://localhost:${port}`)
  ).replace(/\/api\/?$|\/+$/, '');
  const frontendUrl = allowedOrigins[0];
  console.log(
    [
      '',
      'Light Human LMS API is running',
      `  API:      ${baseUrl}/api`,
      `  Swagger:  ${baseUrl}/api/docs`,
      `  Frontend: ${frontendUrl}`,
      '',
    ].join('\n'),
  );
}

bootstrap();
