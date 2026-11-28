import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InternalSecretGuard } from '../../core/guards/internal-secret.guard.js';
import { SendAuthEmailDto } from './dto/send-auth-email.dto.js';
import { EmailService } from './email.service.js';

@ApiExcludeController()
@Controller('internal/email')
@UseGuards(InternalSecretGuard)
@Throttle({ default: { limit: 10, ttl: 60_000 } })
export class InternalEmailController {
  constructor(private readonly email: EmailService) {}

  @Post('verification')
  @HttpCode(HttpStatus.OK)
  async sendVerification(@Body() { to, name, url }: SendAuthEmailDto) {
    await this.email.sendVerificationEmail(to, name, url);
    return { success: true };
  }

  @Post('password-reset')
  @HttpCode(HttpStatus.OK)
  async sendPasswordReset(@Body() { to, name, url }: SendAuthEmailDto) {
    await this.email.sendPasswordResetEmail(to, name, url);
    return { success: true };
  }
}
