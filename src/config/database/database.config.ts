import type { DataSourceOptions } from 'typeorm';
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
    entities: [],
    synchronize: false,
    migrationsRun: false,
    logging: false,
    installExtensions: false,
  };
}
