import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { Account } from '../../app/auth/entities/account.entity.js';
import { Session } from '../../app/auth/entities/session.entity.js';
import { Verification } from '../../app/auth/entities/verification.entity.js';
import { User } from '../../app/user/entities/user.entity.js';
import { validateDatabaseEnv } from '../env.validation.js';
import { createDatabaseOptions } from './database.config.js';
import { PostgresDataSource } from './postgres-data-source.js';
import { TypeOrmConfigService } from './typeorm-config.service.js';

describe('TypeOrmConfigService', () => {
  it('maps validated settings and keeps schema changes explicit', () => {
    const env = validateDatabaseEnv({
      DB_HOST: '127.0.0.1',
      DB_PORT: '55432',
      DB_USERNAME: 'test-user',
      DB_PASSWORD: 'test-password',
      DB_NAME: 'test-db',
    });
    const database = createDatabaseOptions(env);
    const service = new TypeOrmConfigService(new ConfigService({ database }));
    const options = service.createTypeOrmOptions();

    expect(options).toMatchObject({
      type: 'postgres',
      host: '127.0.0.1',
      port: 55432,
      username: 'test-user',
      password: 'test-password',
      database: 'test-db',
      synchronize: false,
      migrationsRun: false,
      logging: false,
      installExtensions: false,
    });
    expect(options.entities).toEqual([User, Account, Session, Verification]);
    expect(options).not.toHaveProperty('autoLoadEntities');
  });

  it('replaces connection errors before Nest or the CLI can log them', async () => {
    const initialize = vi.spyOn(DataSource.prototype, 'initialize');
    initialize.mockRejectedValueOnce(new Error('private connection details'));
    try {
      const dataSource = new PostgresDataSource({ type: 'postgres' });
      await expect(dataSource.initialize()).rejects.toEqual(
        new Error(
          'PostgreSQL initialization failed. Check the DB_* settings, database availability, and entity mappings.',
        ),
      );
    } finally {
      initialize.mockRestore();
    }
  });
});
