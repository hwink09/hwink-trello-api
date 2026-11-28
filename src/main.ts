import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ConfigService } from '@nestjs/config';
import { Logger } from 'nestjs-pino';
import { setupApp } from './bootstrap/setup-app.js';
import { setupSwagger } from './bootstrap/setup-swagger.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Env } from './config/env.validation.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  const logger = app.get(Logger);
  app.useLogger(logger);

  const config = app.get<ConfigService<Env, true>>(ConfigService);
  setupApp(app, config);
  const swaggerEnabled = setupSwagger(app, config);
  app.enableShutdownHooks();

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  logger.log(`Application is running on port: ${port}`);
  if (swaggerEnabled) {
    logger.log(
      `Swagger documentation available at http://localhost:${port}/docs`,
    );
  }
}
await bootstrap().catch((error) => {
  console.error('Bootstrap failed: ', error);
  process.exit(1);
});
