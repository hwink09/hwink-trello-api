import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    env: {
      NODE_ENV: 'test',
      PORT: '8080',
      CLIENT_URL: 'http://localhost:5173/',
      CORS_OTHER_URL: '',
      DB_HOST: 'localhost',
      DB_PORT: '5432',
      DB_USERNAME: 'test',
      DB_PASSWORD: 'test',
      DB_NAME: 'test',
      THROTTLE_TTL_MS: '60000',
      THROTTLE_LIMIT: '3',
    },
  },
});
