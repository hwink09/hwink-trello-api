import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createDatabaseOptions } from './config/database/database.config.js';
import { DatabaseModule } from './config/database/database.module.js';
import { getEnvFilePaths } from './config/env.files.js';
import { validateEnv } from './config/env.validation.js';
import { PinoLoggerModule } from './config/logger/logger.module.js';
import { AppThrottlerModule } from './config/throttler/throttler.module.js';
import { APP_GUARD, APP_FILTER } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AllExceptionsFilter } from './core/filters/all-exceptions.filter.js';
import { AuthModule } from './app/auth/auth.module.js';
import { EmailModule } from './app/email/email.module.js';
import { UserModule } from './app/user/user.module.js';

const envFilePaths = getEnvFilePaths();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      skipProcessEnv: true,
      validate: (values) => {
        const env = validateEnv(values);
        return { ...env, database: createDatabaseOptions(env) };
      },
      envFilePath: envFilePaths,
      ignoreEnvFile: envFilePaths.length === 0,
    }),
    PinoLoggerModule,
    AppThrottlerModule,
    DatabaseModule,
    UserModule,
    AuthModule,
    EmailModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
