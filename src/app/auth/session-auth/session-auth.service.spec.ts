import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../../user/entities/user.entity.js';
import { Session } from '../entities/session.entity.js';
import { SessionAuthService } from './session-auth.service.js';

describe('SessionAuthService', () => {
  const query = {
    innerJoinAndSelect: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    getOne: vi.fn<() => Promise<Session | null>>(),
  };
  const sessions = { createQueryBuilder: vi.fn(() => query) };
  const user = Object.assign(new User(), { id: 'user-id' });
  const expiresAt = new Date('2099-01-01T00:00:00Z');
  const request = {
    headersDistinct: { authorization: ['bEaReR opaque.token-1'] },
  };
  let service: SessionAuthService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      providers: [
        SessionAuthService,
        { provide: getRepositoryToken(Session), useValue: sessions },
      ],
    }).compile();
    service = module.get(SessionAuthService);
  });

  beforeEach(() => {
    vi.clearAllMocks();
    query.getOne.mockResolvedValue(null);
  });

  it('resolves the associated user and safe metadata with a single exact lookup', async () => {
    query.getOne.mockResolvedValue(
      Object.assign(new Session(), { user, expiresAt, token: 'unexposed' }),
    );

    await expect(service.resolveSessionContext(request)).resolves.toEqual({
      user,
      session: { expiresAt },
    });
    expect(query.getOne).toHaveBeenCalledTimes(1);
    expect(query.innerJoinAndSelect).toHaveBeenCalledWith(
      'session.user',
      'user',
    );
    expect(query.where).toHaveBeenCalledWith('session.token = :token', {
      token: 'opaque.token-1',
    });
  });

  it.each([
    { authorization: undefined },
    { authorization: ['Bearer'] },
    { authorization: ['Basic opaque'] },
    { authorization: ['Bearer opaque token'] },
    { authorization: ['Bearer a%2Eb'] },
    { authorization: ['Bearer valid, Bearer other'] },
    { authorization: ['Bearer valid', 'Bearer other'] },
    { authorization: [`Bearer ${'a'.repeat(4097)}`] },
  ])(
    'rejects absent, malformed or duplicate headers before querying',
    async ({ authorization }) => {
      await expect(
        service.resolveSessionContext({ headersDistinct: { authorization } }),
      ).resolves.toBeNull();
      expect(sessions.createQueryBuilder).not.toHaveBeenCalled();
    },
  );

  it('rejects unknown and expired sessions', async () => {
    await expect(service.resolveAuthenticatedUser(request)).resolves.toBeNull();
    query.getOne.mockResolvedValue(
      Object.assign(new Session(), { user, expiresAt: new Date(0) }),
    );
    await expect(service.resolveAuthenticatedUser(request)).resolves.toBeNull();
  });

  it('masks repository errors that could contain session credentials', async () => {
    query.getOne.mockRejectedValue(
      new Error('database rejected opaque.token-1'),
    );
    await expect(service.resolveSessionContext(request)).rejects.toThrow(
      'Session lookup unavailable',
    );
  });
});
