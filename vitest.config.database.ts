import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    include: ['test/database.integration-spec.ts'],
    env: {
      NODE_ENV: 'test',
      CLIENT_URL: 'http://localhost:5173',
      CORS_OTHER_URL: '',
      DB_HOST: process.env.TEST_DB_HOST ?? '',
      DB_PORT: process.env.TEST_DB_PORT ?? '',
      DB_USERNAME: process.env.TEST_DB_USERNAME ?? '',
      DB_PASSWORD: process.env.TEST_DB_PASSWORD ?? '',
      DB_NAME: process.env.TEST_DB_NAME ?? '',
    },
  },
});
