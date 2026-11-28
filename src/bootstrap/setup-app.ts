import { ValidationPipe, VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation.js';
import { correlationIdMiddleware } from '../core/middlewares/correlation-id.middleware.js';
import { CORRELATION_ID_HEADER } from '../shared/constants/correlation-id.js';

export function setupApp(
  app: NestExpressApplication,
  config: ConfigService<Env, true>,
) {
  app.use(correlationIdMiddleware);

  const origins = new Set([
    ...config.get('CLIENT_URL', { infer: true }),
    ...config.get('CORS_OTHER_URL', { infer: true }),
  ]);
  app.enableCors({
    origin: (origin, callback) => callback(null, !origin || origins.has(origin)),
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'X-Requested-With',
      CORRELATION_ID_HEADER,
    ],
    exposedHeaders: [CORRELATION_ID_HEADER],
    credentials: true,
  });

  app.use(cookieParser());

  // Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  // API Versioning
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
}
