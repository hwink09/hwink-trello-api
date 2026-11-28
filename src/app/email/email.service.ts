import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import nodemailer from 'nodemailer';
import type { SMTPSentMessageInfo, Transporter } from 'nodemailer';
import type { Env } from '../../config/env.validation.js';
import { formatAuthEmail } from './auth-email.template.js';

interface EmailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

@Injectable()
export class EmailService {
  private readonly transporter?: Transporter<SMTPSentMessageInfo>;
  private readonly from?: string;

  constructor(
    private readonly config: ConfigService<Env, true>,
    @Inject(PinoLogger) private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(EmailService.name);
    const user = config.get('SMTP_USER', { infer: true });
    const pass = config.get('SMTP_PASS', { infer: true });
    this.from = config.get('SMTP_FROM', { infer: true });

    if (user && pass && this.from) {
      this.transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 30_000,
        disableFileAccess: true,
        disableUrlAccess: true,
      });
    }
  }

  async sendEmail(options: EmailOptions): Promise<void> {
    if (!this.transporter) {
      throw new ServiceUnavailableException('Email delivery is unavailable');
    }

    try {
      const info = await this.transporter.sendMail({
        ...options,
        from: { name: 'Hwink Trello', address: this.from },
      });
      if (info.accepted.length > 0 && info.rejected.length === 0) return;
    } catch {
      // SMTP diagnostics can include recipient data and message content.
    }

    this.logger.error('email.delivery_failed');
    throw new BadGatewayException('Email delivery failed');
  }

  sendVerificationEmail(to: string, name: string, url: string): Promise<void> {
    return this.sendAuthEmail(to, name, url, 'Verify your email');
  }

  sendPasswordResetEmail(to: string, name: string, url: string): Promise<void> {
    return this.sendAuthEmail(to, name, url, 'Reset your password');
  }

  private async sendAuthEmail(
    to: string,
    name: string,
    url: string,
    action: string,
  ) {
    const link = URL.parse(url);
    const trustedOrigins = this.config.get('CLIENT_URL', { infer: true });
    const isProduction =
      this.config.get('NODE_ENV', { infer: true }) === 'production';
    if (
      !link ||
      !/^https?:\/\/[^/?#@\\]+(?:[/?#]|$)/i.test(url) ||
      /[\\\s\p{Cc}]/u.test(url) ||
      link.username ||
      link.password ||
      (link.protocol !== 'https:' &&
        (isProduction || link.protocol !== 'http:')) ||
      !trustedOrigins.includes(link.origin)
    ) {
      throw new BadRequestException('Untrusted authentication link');
    }

    await this.sendEmail({ to, ...formatAuthEmail(name, link.href, action) });
  }
}
