import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import type { DataSource, EntityManager } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { Account } from '../src/app/auth/entities/account.entity.js';
import { Session } from '../src/app/auth/entities/session.entity.js';
import { Verification } from '../src/app/auth/entities/verification.entity.js';
import { SessionAuthService } from '../src/app/auth/session-auth/session-auth.service.js';
import { User } from '../src/app/user/entities/user.entity.js';
import { UserRole } from '../src/app/user/user-role.enum.js';
import { CreateUserAndAuthTables1795860000000 } from '../src/database/migrations/1795860000000-CreateUserAndAuthTables.js';
import { insertDevelopmentUsers } from '../src/database/seeds/seed-users.js';

const uuidV7 =
  /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

describe('PostgreSQL integration', () => {
  it('generates UUIDv7 through the Nest connection and closes it', async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app = module.createNestApplication();
    const dataSource = app.get<DataSource>(getDataSourceToken());

    try {
      await app.init();
      expect(dataSource.isInitialized).toBe(true);
      const [row] = await dataSource.query<
        { database_name: string; id: string; timestamp_ms: string }[]
      >(`
        SELECT current_database() AS database_name,
          generate_uuid_v7() AS id,
          floor(extract(epoch FROM clock_timestamp()) * 1000)::text AS timestamp_ms
      `);
      expect(row.database_name).toBe(process.env.DB_NAME?.trim());
      expect(row.id).toMatch(uuidV7);
      const uuidTimestamp = Number.parseInt(
        row.id.slice(0, 13).replace('-', ''),
        16,
      );
      expect(Math.abs(uuidTimestamp - Number(row.timestamp_ms))).toBeLessThan(
        5000,
      );
    } finally {
      await app.close();
    }

    expect(dataSource.isInitialized).toBe(false);
  });
});

class RollbackFixture extends Error {}

describe('Phase 2 PostgreSQL schema', () => {
  let module: TestingModule;
  let source: DataSource;

  beforeAll(async () => {
    module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    source = module.get<DataSource>(getDataSourceToken());
  });

  afterAll(async () => {
    await module?.close();
  });

  async function withFixtures(run: (manager: EntityManager) => Promise<void>) {
    try {
      await source.transaction(async (manager) => {
        await run(manager);
        throw new RollbackFixture();
      });
    } catch (error) {
      if (!(error instanceof RollbackFixture)) throw error;
    }
  }

  it('maps all fields and resolves a database session and its associated user', async () => {
    await withFixtures(async (manager) => {
      const email = `${randomUUID()}@example.test`;
      const token = randomUUID();
      const [user] = await manager.query<User[]>(
        'INSERT INTO "user" ("name", "email") VALUES ($1, $2) RETURNING id, role, email_verified AS "emailVerified", image',
        ['Fixture Owner', email],
      );
      const [account] = await manager.query<Pick<Account, 'id'>[]>(
        'INSERT INTO "account" ("user_id", "provider_id", "account_id") VALUES ($1, $2, $3) RETURNING id',
        [user.id, 'credential', user.id],
      );
      const [session] = await manager.query<
        Pick<Session, 'id' | 'expiresAt'>[]
      >(
        `INSERT INTO "session" ("user_id", "token", "expires_at", "ip_address", "user_agent")
         VALUES ($1, $2, now() + interval '1 hour', '192.0.2.1', 'fixture')
         RETURNING id, expires_at AS "expiresAt"`,
        [user.id, token],
      );
      const [verification] = await manager.query<Pick<Verification, 'id'>[]>(
        `INSERT INTO "verification" ("identifier", "value", "expires_at")
         VALUES ($1, $2, now() + interval '1 hour') RETURNING id`,
        [email, 'temporary-verification-value'],
      );

      for (const row of [user, account, session, verification]) {
        expect(row.id).toMatch(uuidV7);
      }
      expect(user).toMatchObject({
        role: UserRole.CLIENT,
        emailVerified: false,
        image: null,
      });
      expect(
        await manager.findOneBy(Account, { id: account.id }),
      ).toMatchObject({
        userId: user.id,
        accountId: user.id,
        providerId: 'credential',
        accessTokenExpiresAt: null,
        refreshTokenExpiresAt: null,
        scope: null,
      });
      const stored = await manager.findOneBy(Session, { id: session.id });
      expect(stored).toMatchObject({
        userId: user.id,
        ipAddress: '192.0.2.1',
        userAgent: 'fixture',
      });
      expect(stored.token).toBeUndefined();
      expect(
        await manager.findOneBy(Verification, { id: verification.id }),
      ).toMatchObject({
        identifier: email,
        expiresAt: expect.any(Date),
      });

      const sessionAuth = new SessionAuthService(
        manager.getRepository(Session),
      );
      const request = {
        headersDistinct: { authorization: [`Bearer ${token}`] },
      };
      await expect(
        sessionAuth.resolveSessionContext(request),
      ).resolves.toMatchObject({
        user: {
          id: user.id,
          email,
          createdAt: expect.any(Date),
          updatedAt: expect.any(Date),
        },
        session: { expiresAt: session.expiresAt },
      });

      for (const expiry of ['-infinity', 'infinity']) {
        const invalidToken = randomUUID();
        await manager.query(
          'INSERT INTO "session" ("user_id", "token", "expires_at") VALUES ($1, $2, $3)',
          [user.id, invalidToken, expiry],
        );
        await expect(
          sessionAuth.resolveSessionContext({
            headersDistinct: { authorization: [`Bearer ${invalidToken}`] },
          }),
        ).resolves.toBeNull();
      }

      await manager.delete(User, user.id);
      await expect(
        sessionAuth.resolveSessionContext(request),
      ).resolves.toBeNull();
      expect(await manager.existsBy(Account, { id: account.id })).toBe(false);
      expect(await manager.existsBy(Session, { id: session.id })).toBe(false);
    });
  });

  it('enforces unique keys, enum values and foreign keys', async () => {
    await withFixtures(async (manager) => {
      const email = `${randomUUID()}@example.test`;
      const insertUser =
        'INSERT INTO "user" ("name", "email") VALUES ($1, $2) RETURNING id';
      const insertAccount =
        'INSERT INTO "account" ("user_id", "provider_id", "account_id") VALUES ($1, $2, $3)';
      const insertSession =
        'INSERT INTO "session" ("user_id", "token", "expires_at") VALUES ($1, $2, now())';
      const [user] = await manager.query<Pick<User, 'id'>[]>(insertUser, [
        'Original',
        email,
      ]);
      const account = [user.id, 'credential', user.id];
      const token = randomUUID();
      const missingUserId = randomUUID();
      await manager.query(insertAccount, account);
      await manager.query(insertSession, [user.id, token]);

      async function expectViolation(
        sql: string,
        parameters: string[],
        code: string,
        constraint?: string,
      ) {
        await expect(
          manager.transaction((savepoint) => savepoint.query(sql, parameters)),
        ).rejects.toMatchObject({
          driverError: { code, ...(constraint ? { constraint } : {}) },
        });
      }

      await expectViolation(
        insertUser,
        ['Duplicate', email],
        '23505',
        'uq_user_email',
      );
      await expectViolation(
        insertAccount,
        account,
        '23505',
        'uq_account_provider_account',
      );
      await expectViolation(
        insertSession,
        [user.id, token],
        '23505',
        'uq_session_token',
      );
      await expectViolation(
        insertAccount,
        [missingUserId, 'credential', missingUserId],
        '23503',
        'fk_account_user',
      );
      await expectViolation(
        insertSession,
        [missingUserId, randomUUID()],
        '23503',
        'fk_session_user',
      );
      await expectViolation(
        'UPDATE "user" SET role = $1 WHERE id = $2',
        ['customer', user.id],
        '22P02',
      );
    });
  });

  it('reverts and reapplies the auth schema within an isolated transaction', async () => {
    await withFixtures(async (manager) => {
      const queryRunner = manager.queryRunner;
      const migration = new CreateUserAndAuthTables1795860000000();
      const tables = ['user', 'account', 'session', 'verification'];

      await migration.down(queryRunner);
      for (const table of tables) {
        expect(await queryRunner.hasTable(table)).toBe(false);
      }
      const [generator] = await manager.query<{ id: string }[]>(
        'SELECT generate_uuid_v7() AS id',
      );
      expect(generator.id).toMatch(uuidV7);

      await migration.up(queryRunner);
      for (const table of tables) {
        expect(await queryRunner.hasTable(table)).toBe(true);
      }
    });
  });

  it('seeds development users idempotently and leaves existing accounts unchanged', async () => {
    await withFixtures(async (manager) => {
      await manager.query(
        'CREATE TEMP TABLE "user" (LIKE public."user" INCLUDING ALL) ON COMMIT DROP',
      );

      expect(await insertDevelopmentUsers(manager)).toBe(5);
      const readUsers = () =>
        manager.query<
          {
            id: string;
            name: string;
            email: string;
            role: UserRole;
            verified: boolean;
          }[]
        >(
          'SELECT id, name, email, role, email_verified AS verified FROM "user" ORDER BY email',
        );
      const users = await readUsers();
      expect(
        users.map(({ name, email, role, verified }) => [
          name,
          email,
          role,
          verified,
        ]),
      ).toEqual([
        ['Hwink Admin', 'admin@example.test', UserRole.ADMIN, true],
        ['Alex Morgan', 'alex@example.test', UserRole.CLIENT, true],
        ['Jordan Lee', 'jordan@example.test', UserRole.CLIENT, true],
        ['Minh Nguyen', 'minh@example.test', UserRole.CLIENT, true],
        ['Taylor Smith', 'taylor@example.test', UserRole.CLIENT, true],
      ]);
      for (const user of users) expect(user.id).toMatch(uuidV7);

      await manager.query(
        'UPDATE "user" SET "role" = $1, "name" = $2, "email_verified" = false WHERE "email" = $3',
        [UserRole.CLIENT, 'Existing account', 'admin@example.test'],
      );
      const before = await readUsers();
      expect(await insertDevelopmentUsers(manager)).toBe(0);
      expect(await readUsers()).toEqual(before);
    });
  });
});
