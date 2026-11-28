import type { DataSourceOptions } from 'typeorm';
import { Account } from '../../app/auth/entities/account.entity.js';
import { Session } from '../../app/auth/entities/session.entity.js';
import { Verification } from '../../app/auth/entities/verification.entity.js';
import { User } from '../../app/user/entities/user.entity.js';
import type { DatabaseEnv } from '../env.validation.js';

export type DatabaseOptions = Extract<DataSourceOptions, { type: 'postgres' }>;

export function createDatabaseOptions(env: DatabaseEnv): DatabaseOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    entities: [User, Account, Session, Verification],
    synchronize: false,
    migrationsRun: false,
    logging: false,
    installExtensions: false,
  };
}
