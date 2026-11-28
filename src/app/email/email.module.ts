import { Module } from '@nestjs/common';
import { PinoLoggerModule } from '../../config/logger/logger.module.js';
import { InternalSecretGuard } from '../../core/guards/internal-secret.guard.js';
import { EmailService } from './email.service.js';
import { InternalEmailController } from './internal-email.controller.js';

@Module({
  imports: [PinoLoggerModule],
  controllers: [InternalEmailController],
  providers: [EmailService, InternalSecretGuard],
})
export class EmailModule {}
