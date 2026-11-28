import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import type { Repository } from 'typeorm';
import type { User } from '../../user/entities/user.entity.js';
import { Session } from '../entities/session.entity.js';

interface SessionContext {
  user: User;
  session: Pick<Session, 'expiresAt'>;
}

@Injectable()
export class SessionAuthService {
  constructor(
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
  ) {}

  async resolveSessionContext(
    request: Pick<Request, 'headersDistinct'>,
  ): Promise<SessionContext | null> {
    const authorization = request.headersDistinct.authorization;
    if (authorization?.length !== 1) return null;

    const token = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/i.exec(
      authorization[0],
    )?.[1];
    if (!token || token.length > 4096) return null;

    let row: Session | null;
    try {
      row = await this.sessions
        .createQueryBuilder('session')
        .innerJoinAndSelect('session.user', 'user')
        .where('session.token = :token', { token })
        .getOne();
    } catch {
      // Driver errors may contain query details, including the credential.
      throw new ServiceUnavailableException('Session lookup unavailable');
    }

    // PostgreSQL also supports infinite timestamps, which the driver returns as numbers.
    const expiresAt = row?.expiresAt;
    const active =
      expiresAt instanceof Date && expiresAt.getTime() > Date.now();
    if (!row?.user || !active) return null;

    return { user: row.user, session: { expiresAt } };
  }

  async resolveAuthenticatedUser(
    request: Pick<Request, 'headersDistinct'>,
  ): Promise<User | null> {
    const context = await this.resolveSessionContext(request);
    return context?.user ?? null;
  }
}
