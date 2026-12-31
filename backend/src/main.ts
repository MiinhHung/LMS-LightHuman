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
  const corsOrigins = (
    process.env.CORS_ORIGIN || 'http://localhost:3000'
  ).split(',');
  app.enableCors({
    origin: corsOrigins,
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

  const port = Number(process.env.API_PORT) || 4000;
  await app.listen(port);
  const baseUrl = `http://localhost:${port}`;
  const frontendUrl = corsOrigins[0].trim();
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
