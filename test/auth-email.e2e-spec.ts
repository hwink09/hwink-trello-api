import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ApiExcludeController } from '@nestjs/swagger';
import type { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { AuthModule } from '../src/app/auth/auth.module.js';
import { Session } from '../src/app/auth/entities/session.entity.js';
import { User } from '../src/app/user/entities/user.entity.js';
import { UserRole } from '../src/app/user/user-role.enum.js';
import { setupApp } from '../src/bootstrap/setup-app.js';
import { setupSwagger } from '../src/bootstrap/setup-swagger.js';
import type { Env } from '../src/config/env.validation.js';
import { Roles } from '../src/core/decorators/roles.decorator.js';
import { RolesWithGuard } from '../src/core/decorators/roles-with-guard.decorator.js';
import { AuthGuard } from '../src/core/guards/auth.guard.js';
import type { AuthenticatedRequest } from '../src/core/guards/auth.guard.js';
import { ResEx } from '../src/swagger/response-examples.js';

const { secret, sendMail } = vi.hoisted(() => {
  process.env.THROTTLE_LIMIT = '100';
  process.env.SMTP_USER = 'sender@example.test';
  process.env.SMTP_PASS = 'test-smtp-password';
  process.env.SMTP_FROM = 'sender@example.test';
  const secret = 'test_internal_secret_012345678901';
  process.env.INTERNAL_API_SECRET = secret;
  return { secret, sendMail: vi.fn() };
});

vi.mock('nodemailer', () => ({
  default: { createTransport: () => ({ sendMail }) },
}));

@ApiExcludeController()
@Controller('guard-probe')
@RolesWithGuard(UserRole.ADMIN)
class GuardProbeController {
  @Get('admin')
  admin(@Req() request: AuthenticatedRequest) {
    return { role: request.user.role };
  }

  @Get('client')
  @Roles(UserRole.CLIENT)
  client(@Req() request: AuthenticatedRequest) {
    return { role: request.user.role };
  }
}

@ApiExcludeController()
@Controller('authenticated-probe')
@UseGuards(AuthGuard)
class AuthenticatedProbeController {
  @Get()
  currentUser(@Req() request: AuthenticatedRequest) {
    return { id: request.user.id };
  }
}

const user: User = Object.assign(new User(), {
  id: '01900000-0000-7000-8000-000000000001',
  name: 'Test User',
  email: 'user@example.test',
  emailVerified: true,
  image: null,
  role: UserRole.CLIENT,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  password: 'excluded-test-secret',
});
const expiresAt = new Date('2099-01-01T00:00:00Z');
const authEmail = {
  to: 'user@example.test',
  name: '<b>A & B</b>',
  url: 'http://localhost:5173/auth/verify?token=temporary&callback=home',
};

describe('Phase 2 HTTP (e2e)', () => {
  let app: NestExpressApplication;
  const rows = new Map([
    [
      'client-token',
      Object.assign(new Session(), {
        user,
        expiresAt,
        token: 'client-token',
        ipAddress: '192.0.2.1',
      }),
    ],
    [
      'admin-token',
      Object.assign(new Session(), {
        user: Object.assign(new User(), user, { role: UserRole.ADMIN }),
        expiresAt,
      }),
    ],
  ]);
  const findSession = vi.fn((token: string) =>
    Promise.resolve(rows.get(token) ?? null),
  );

  async function createApp(nodeEnv: Env['NODE_ENV'] = 'development') {
    const module = await Test.createTestingModule({
      imports: [AppModule, AuthModule],
      controllers: [GuardProbeController, AuthenticatedProbeController],
    })
      .overrideProvider(getDataSourceToken())
      .useValue(new DataSource({ type: 'postgres' }))
      .overrideProvider(getRepositoryToken(Session))
      .useValue({
        createQueryBuilder: () => {
          let token: string;
          return {
            innerJoinAndSelect: vi.fn().mockReturnThis(),
            where(_condition: string, params: { token: string }) {
              token = params.token;
              return this;
            },
            getOne: () => findSession(token),
          };
        },
      })
      .compile();

    const instance = module.createNestApplication<NestExpressApplication>();
    const config = instance.get<ConfigService<Env, true>>(ConfigService);
    const previousEnv = process.env.NODE_ENV;
    config.set('NODE_ENV', nodeEnv);
    try {
      setupApp(instance, config);
      setupSwagger(instance, config);
    } finally {
      process.env.NODE_ENV = previousEnv;
    }
    await instance.init();
    return instance;
  }

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    sendMail
      .mockReset()
      .mockResolvedValue({ accepted: [authEmail.to], rejected: [] });
  });

  it('keeps anonymous response shapes and ignores cookie-only credentials', async () => {
    const server = request(app.getHttpServer());
    await server
      .get('/api/v1/auth/me')
      .expect('Cache-Control', 'no-store')
      .expect(200, {
        success: false,
        authenticated: false,
        message: 'Not authenticated',
        user: null,
      });
    await server
      .get('/api/v1/auth/session')
      .expect(200, { success: false, authenticated: false });
    await server
      .get('/api/v1/auth/check')
      .set('Cookie', 'better-auth.session_token=client-token.unverified')
      .expect(200, { authenticated: false, user: null });
  });

  it('returns a safe user DTO and session expiry, using Bearer when cookies are present', async () => {
    const server = request(app.getHttpServer());
    const expectedUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      image: user.image,
      emailVerified: true,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };

    await server
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer client-token')
      .expect(200, { success: true, authenticated: true, user: expectedUser });
    await server
      .get('/api/v1/auth/session')
      .set('Authorization', 'Bearer client-token')
      .set('Cookie', 'better-auth.session_token=admin-token.unverified')
      .expect('Cache-Control', 'no-store')
      .expect(200, {
        success: true,
        authenticated: true,
        user: expectedUser,
        session: { expiresAt: expiresAt.toISOString() },
      });
    await server
      .get('/api/v1/auth/check')
      .set('Authorization', 'Bearer client-token')
      .expect(200, { authenticated: true, user: expectedUser });
  });

  it('authenticates first and enforces the role on the handler or controller', async () => {
    const server = request(app.getHttpServer());
    await server.get('/api/v1/authenticated-probe').expect(401);
    await server
      .get('/api/v1/authenticated-probe')
      .set('Authorization', 'Bearer client-token.invalid')
      .expect(401);
    await server
      .get('/api/v1/authenticated-probe')
      .set({ Authorization: ['Bearer client-token', 'Bearer admin-token'] })
      .expect(401);
    await server
      .get('/api/v1/authenticated-probe')
      .set('Authorization', 'Bearer client-token')
      .expect(200, { id: user.id });
    await server.get('/api/v1/guard-probe/admin').expect(401);
    await server
      .get('/api/v1/guard-probe/admin')
      .set('Authorization', 'Bearer client-token')
      .expect(403);
    await server
      .get('/api/v1/guard-probe/admin')
      .set('Authorization', 'Bearer admin-token')
      .expect(200, { role: UserRole.ADMIN });
    await server
      .get('/api/v1/guard-probe/client')
      .set('Authorization', 'Bearer client-token')
      .expect(200, { role: UserRole.CLIENT });
  });

  it('rejects missing, invalid or duplicate internal secrets', async () => {
    const server = request(app.getHttpServer());
    const path = '/api/v1/internal/email/verification';
    await server.post(path).send(authEmail).expect(401);
    await server
      .post(path)
      .set('x-internal-secret', 'wrong')
      .send(authEmail)
      .expect(401);
    await server
      .post(path)
      .set({ 'x-internal-secret': [secret, secret] })
      .send(authEmail)
      .expect(401);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it.each([
    ['verification', 'Verify your email'],
    ['password-reset', 'Reset your password'],
  ])(
    'delivers %s with escaped HTML and a plain-text fallback',
    async (route, action) => {
      await request(app.getHttpServer())
        .post(`/api/v1/internal/email/${route}`)
        .set('x-internal-secret', secret)
        .send(authEmail)
        .expect(200, { success: true });
      expect(sendMail).toHaveBeenCalledExactlyOnceWith({
        from: { name: 'Hwink Trello', address: 'sender@example.test' },
        to: authEmail.to,
        subject: `${action} | Hwink Trello`,
        html: expect.stringContaining('&lt;b&gt;A &amp; B&lt;/b&gt;'),
        text: expect.stringContaining(authEmail.url),
      });
      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining('token=temporary&amp;callback=home'),
        }),
      );
    },
  );

  it.each([
    { url: 'https://not-trusted.example/auth/verify?token=temporary' },
    { url: 'http://someone@localhost:5173/auth/verify' },
    { url: 'javascript:alert(1)' },
    { name: 101 },
    { to: 'not-an-email' },
  ])(
    'rejects invalid email fields and untrusted links (%j)',
    async (overrides) => {
      await request(app.getHttpServer())
        .post('/api/v1/internal/email/password-reset')
        .set('x-internal-secret', secret)
        .send({ ...authEmail, ...overrides })
        .expect(400);
      expect(sendMail).not.toHaveBeenCalled();
    },
  );

  it('reports SMTP failures without leaking diagnostics as a response', async () => {
    sendMail.mockRejectedValueOnce(
      new Error('sensitive SMTP diagnostic token=temporary'),
    );
    const response = await request(app.getHttpServer())
      .post('/api/v1/internal/email/verification')
      .set('x-internal-secret', secret)
      .send(authEmail)
      .expect(502);
    expect(response.body).toMatchObject({
      success: false,
      message: 'Email delivery failed',
    });
    expect(response.text).not.toContain('temporary');
  });

  it('reports a rejected recipient as a delivery failure', async () => {
    sendMail.mockResolvedValueOnce({ accepted: [], rejected: [authEmail.to] });
    await request(app.getHttpServer())
      .post('/api/v1/internal/email/password-reset')
      .set('x-internal-secret', secret)
      .send(authEmail)
      .expect(502);
  });

  it('requires HTTPS for authentication links in production', async () => {
    const config = app.get<ConfigService<Env, true>>(ConfigService);
    const nodeEnv = config.get('NODE_ENV', { infer: true });
    config.set('NODE_ENV', 'production');
    try {
      await request(app.getHttpServer())
        .post('/api/v1/internal/email/password-reset')
        .set('x-internal-secret', secret)
        .send(authEmail)
        .expect(400);
      expect(sendMail).not.toHaveBeenCalled();
    } finally {
      config.set('NODE_ENV', nodeEnv);
    }
  });

  it('limits attempts per route before delivery', async () => {
    const isolatedApp = await createApp();
    try {
      const server = request(isolatedApp.getHttpServer());
      for (let attempt = 0; attempt < 10; attempt++) {
        await server
          .post('/api/v1/internal/email/verification')
          .set('x-internal-secret', secret)
          .send(authEmail)
          .expect(200);
      }
      await server
        .post('/api/v1/internal/email/verification')
        .set('x-internal-secret', secret)
        .send(authEmail)
        .expect('Retry-After', /^\d+$/)
        .expect(429);
      expect(sendMail).toHaveBeenCalledTimes(10);
    } finally {
      await isolatedApp.close();
    }
  });

  it('serves Swagger UI and a public OpenAPI document in development', async () => {
    const server = request(app.getHttpServer());
    const ui = await server
      .get('/docs')
      .expect(200)
      .expect('Content-Type', /html/);
    expect(ui.text).toContain('swagger-ui-bundle.js');
    await server.get('/docs/swagger-ui-bundle.js').expect(200);
    await server.get('/docs-yaml').expect(404);

    const response = await server
      .get('/docs-json')
      .expect(200)
      .expect('Content-Type', /json/);
    const document: OpenAPIObject = response.body;
    expect(document.openapi).toMatch(/^3\.0\.\d+$/);
    expect(document.info).toMatchObject({
      title: 'Hwink Trello API',
      description: 'REST API for the Hwink Trello project management platform',
      version: '1.0',
    });
    expect(document.security).toBeUndefined();
    expect(document.components?.securitySchemes).toEqual({
      bearer: expect.objectContaining({
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'opaque',
      }),
    });
    expect(Object.keys(document.paths).sort()).toEqual([
      '/api/v1/auth/check',
      '/api/v1/auth/me',
      '/api/v1/auth/session',
    ]);
    const userProperties = {
      id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      email: { type: 'string', format: 'email' },
      emailVerified: { type: 'boolean' },
      image: { type: 'string', nullable: true },
      role: { type: 'string', enum: ['admin', 'client'] },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    };
    expect(document.components?.schemas).toEqual({
      UserResponseDto: {
        type: 'object',
        required: Object.keys(userProperties),
        properties: {
          ...userProperties,
          id: { ...userProperties.id, description: 'User UUIDv7' },
        },
      },
    });
  });

  it.each([
    ['me', 'auth_get_me', ResEx.auth.me, ResEx.auth.meUnauthenticated],
    [
      'session',
      'auth_get_session',
      ResEx.auth.session,
      ResEx.auth.sessionUnauthenticated,
    ],
    ['check', 'auth_check', ResEx.auth.check, ResEx.auth.checkUnauthenticated],
  ] as const)(
    'documents both runtime response variants for GET /auth/%s',
    async (route, operationId, authenticated, unauthenticated) => {
      const server = request(app.getHttpServer());
      const { body }: { body: OpenAPIObject } = await server
        .get('/docs-json')
        .expect(200);
      const path = `/api/v1/auth/${route}`;
      const operation = body.paths[path]?.get;
      expect(operation?.operationId).toBe(operationId);
      expect(operation?.security).toEqual([{ bearer: [] }, {}]);
      expect(Object.keys(operation?.responses ?? {})).toEqual([
        '200',
        '429',
        '503',
      ]);
      const tooManyRequests = operation?.responses['429'];
      const unavailable = operation?.responses['503'];
      expect(tooManyRequests).toMatchObject({
        headers: { 'Retry-After': { schema: { type: 'integer' } } },
        content: {
          'application/json': {
            schema: { example: { ...ResEx.error.tooManyRequests, path } },
          },
        },
      });
      expect(unavailable).toMatchObject({
        content: {
          'application/json': {
            schema: { example: { ...ResEx.error.sessionUnavailable, path } },
          },
        },
      });
      findSession.mockRejectedValueOnce(new Error('Repository diagnostic'));
      const lookupFailure = await server
        .get(path)
        .set('Authorization', 'Bearer client-token')
        .set('x-request-id', ResEx.error.sessionUnavailable.requestId)
        .expect(503);
      expect(lookupFailure.body).toEqual({
        ...ResEx.error.sessionUnavailable,
        path,
        timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      });

      const ok = operation?.responses['200'];
      if (!ok || '$ref' in ok) throw new Error('Missing inline 200 response');
      expect(ok.headers).toEqual({
        'Cache-Control': { schema: { type: 'string', enum: ['no-store'] } },
      });
      const media = ok.content?.['application/json'];
      expect(media?.examples).toEqual({
        authenticated: { value: authenticated },
        unauthenticated: { value: unauthenticated },
      });

      const withSession = await server
        .get(path)
        .set('Authorization', 'Bearer client-token')
        .expect('Cache-Control', 'no-store')
        .expect(200);
      const anonymous = await server
        .get(path)
        .expect('Cache-Control', 'no-store')
        .expect(200, unauthenticated);
      expect(Object.keys(withSession.body).sort()).toEqual(
        Object.keys(authenticated).sort(),
      );
      expect(Object.keys(withSession.body.user).sort()).toEqual(
        Object.keys(authenticated.user).sort(),
      );
      expect(authenticated.user.id).toMatch(
        /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/,
      );
      expect(media?.schema).toMatchObject({
        oneOf: [
          {
            type: 'object',
            additionalProperties: false,
            required: Object.keys(withSession.body),
            properties: {
              authenticated: { type: 'boolean', enum: [true] },
              user: { $ref: '#/components/schemas/UserResponseDto' },
            },
          },
          {
            type: 'object',
            additionalProperties: false,
            required: expect.arrayContaining(Object.keys(anonymous.body)),
            properties: { authenticated: { type: 'boolean', enum: [false] } },
          },
        ],
      });
      if (route === 'session') {
        expect(media?.schema).toMatchObject({
          oneOf: [
            {
              properties: {
                session: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['expiresAt'],
                  properties: {
                    expiresAt: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
            {},
          ],
        });
      }
    },
  );

  it.each(['production', 'test'] as const)(
    'keeps docs disabled in %s',
    async (nodeEnv) => {
      const isolatedApp = await createApp(nodeEnv);
      try {
        const server = request(isolatedApp.getHttpServer());
        for (const path of [
          '/docs',
          '/docs-json',
          '/docs-yaml',
          '/docs/swagger-ui-bundle.js',
        ]) {
          await server.get(path).expect(404);
        }
        await server
          .get('/api/v1/auth/check')
          .expect(200, ResEx.auth.checkUnauthenticated);
      } finally {
        await isolatedApp.close();
      }
    },
  );
});
