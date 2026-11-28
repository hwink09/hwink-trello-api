import 'reflect-metadata';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getDefaultParser } from '@nestjs/config';
import { createDatabaseOptions } from '../config/database/database.config.js';
import { PostgresDataSource } from '../config/database/postgres-data-source.js';
import { getEnvFilePaths } from '../config/env.files.js';
import { validateDatabaseEnv } from '../config/env.validation.js';

const parseEnvFile = getDefaultParser();
const envFromFiles: Record<string, string> = {};

for (const path of getEnvFilePaths()) {
  if (!existsSync(path)) {
    continue;
  }

  for (const [key, value] of Object.entries(parseEnvFile(readFileSync(path)))) {
    if (key === '__proto__' || Object.hasOwn(envFromFiles, key)) {
      continue;
    }
    if (value.includes('\0')) {
      throw new Error(
        `Environment variable "${key}" in "${path}" contains a NUL character`,
      );
    }
    envFromFiles[key] = value;
  }
}

const env = validateDatabaseEnv({ ...envFromFiles, ...process.env });

export default new PostgresDataSource({
  ...createDatabaseOptions(env),
  migrations: [join(import.meta.dirname, 'migrations/*.js')],
});
