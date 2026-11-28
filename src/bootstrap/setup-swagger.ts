import type { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Env } from '../config/env.validation.js';

export function setupSwagger(
  app: NestExpressApplication,
  config: ConfigService<Env, true>,
): boolean {
  if (config.get('NODE_ENV', { infer: true }) !== 'development') return false;

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Hwink Trello API')
    .setDescription('REST API for the Hwink Trello project management platform')
    .setVersion('1.0')
    .addBearerAuth({
      type: 'http',
      bearerFormat: 'opaque',
      description: 'Enter the exact opaque PostgreSQL session token.',
    })
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, { raw: ['json'] });
  return true;
}
