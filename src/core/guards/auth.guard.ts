import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { SessionAuthService } from '../../app/auth/session-auth/session-auth.service.js';
import type { User } from '../../app/user/entities/user.entity.js';

export interface AuthenticatedRequest extends Request {
  user?: User;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly sessions: SessionAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.sessions.resolveAuthenticatedUser(request);
    if (!user) throw new UnauthorizedException('Authentication required');

    request.user = user;
    return true;
  }
}
