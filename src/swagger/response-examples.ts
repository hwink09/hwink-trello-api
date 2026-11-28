import { UserRole } from '../app/user/user-role.enum.js';
import type { ApiErrorPayload } from '../shared/helpers/api-error-response.js';

const client = {
  id: '019b76da-a800-7d52-8fb1-1bb45e52cb19',
  name: 'Alex Morgan',
  email: 'alex@example.test',
  emailVerified: true,
  image: null as null,
  role: UserRole.CLIENT,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const admin = {
  ...client,
  id: '019b76da-a800-75c9-931e-c96aaf21f704',
  name: 'Jordan Lee',
  email: 'jordan@example.test',
  role: UserRole.ADMIN,
};

const errorContext = {
  success: false,
  requestId: 'fd370978-d585-4d6d-a7a9-e32cc93cca0e',
  timestamp: '2026-01-01T00:30:00.000Z',
  path: '/api/v1/auth/check',
} as const;

export const ResEx = {
  auth: {
    me: { success: true, authenticated: true, user: client },
    meUnauthenticated: {
      success: false,
      authenticated: false,
      message: 'Not authenticated',
      user: null as null,
    },
    session: {
      success: true,
      authenticated: true,
      user: admin,
      session: { expiresAt: '2026-01-01T01:00:00.000Z' },
    },
    sessionUnauthenticated: { success: false, authenticated: false },
    check: { authenticated: true, user: client },
    checkUnauthenticated: { authenticated: false, user: null as null },
  },
  error: {
    tooManyRequests: {
      ...errorContext,
      statusCode: 429,
      message: 'ThrottlerException: Too Many Requests',
      error: '',
    },
    sessionUnavailable: {
      ...errorContext,
      statusCode: 503,
      message: 'Session lookup unavailable',
      error: 'Service Unavailable',
    },
  } satisfies Record<string, ApiErrorPayload>,
};
