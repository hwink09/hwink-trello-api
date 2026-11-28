import { validateDatabaseEnv, validateEnv } from './env.validation.js';

const requiredEnv = {
  CLIENT_URL: 'http://localhost:5173',
  DB_HOST: 'localhost',
  DB_PORT: '5432',
  DB_USERNAME: 'test',
  DB_PASSWORD: 'test',
  DB_NAME: 'test',
};

describe('validateEnv', () => {
  it('provides the configured defaults as typed values', () => {
    expect(validateEnv(requiredEnv)).toMatchObject({
      NODE_ENV: 'development',
      PORT: 8080,
      CORS_OTHER_URL: [],
      DB_PORT: 5432,
      THROTTLE_TTL_MS: 1000,
      THROTTLE_LIMIT: 60,
    });
  });

  it('normalizes HTTP(S) origins and permits an empty optional list', () => {
    const env = validateEnv({
      ...requiredEnv,
      CLIENT_URL: ' http://localhost:5173/, https://example.com:443 ',
      CORS_OTHER_URL: '',
    });

    expect(env.CLIENT_URL).toEqual([
      'http://localhost:5173',
      'https://example.com',
    ]);
    expect(env.CORS_OTHER_URL).toEqual([]);
  });

  it.each([
    ['PORT', ''],
    ['PORT', '65536'],
    ['PORT', '8080.5'],
    ['THROTTLE_TTL_MS', '2147483648'],
    ['THROTTLE_LIMIT', '0'],
    ['CLIENT_URL', ', ,'],
    ['CORS_OTHER_URL', 'https://example.com/dashboard'],
    ['CORS_OTHER_URL', 'ftp://example.com'],
  ])('rejects unusable %s values', (key, value) => {
    expect(() => validateEnv({ ...requiredEnv, [key]: value })).toThrow(key);
  });
});

describe('database environment validation', () => {
  const databaseEnv = {
    DB_HOST: ' localhost ',
    DB_PORT: '5432',
    DB_USERNAME: ' test ',
    DB_PASSWORD: ' test password ',
    DB_NAME: ' test ',
  };

  it('validates database settings independently of HTTP settings', () => {
    expect(validateDatabaseEnv(databaseEnv)).toEqual({
      NODE_ENV: 'development',
      DB_HOST: 'localhost',
      DB_PORT: 5432,
      DB_USERNAME: 'test',
      DB_PASSWORD: ' test password ',
      DB_NAME: 'test',
    });
  });

  it.each([
    ['DB_HOST', ' '],
    ['DB_PORT', undefined],
    ['DB_PORT', '0'],
    ['DB_PORT', '65536'],
    ['DB_PORT', '5432.5'],
    ['DB_USERNAME', undefined],
    ['DB_PASSWORD', ''],
    ['DB_NAME', ' '],
  ])('rejects unusable %s values in Nest and the CLI', (key, value) => {
    expect(() => validateEnv({ ...requiredEnv, [key]: value })).toThrow(key);
    expect(() => validateDatabaseEnv({ ...databaseEnv, [key]: value })).toThrow(
      key,
    );
  });
});
