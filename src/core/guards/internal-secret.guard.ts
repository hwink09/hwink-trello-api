import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Env } from '../../config/env.validation.js';

@Injectable()
export class InternalSecretGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Env, true>) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const values = request.headersDistinct['x-internal-secret'];
    const expected = this.config.get('INTERNAL_API_SECRET', { infer: true });
    if (!expected || values?.length !== 1) {
      throw new UnauthorizedException('Invalid internal credentials');
    }

    const receivedHash = createHash('sha256').update(values[0]).digest();
    const expectedHash = createHash('sha256').update(expected).digest();
    if (!timingSafeEqual(receivedHash, expectedHash)) {
      throw new UnauthorizedException('Invalid internal credentials');
    }

    return true;
  }
}
