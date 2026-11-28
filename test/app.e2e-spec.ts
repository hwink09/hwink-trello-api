import {
  Body,
  Controller,
  Get,
  Header,
  InternalServerErrorException,
  Post,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { IsNotEmpty, IsString } from 'class-validator';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/bootstrap/setup-app.js';
import type { Env } from '../src/config/env.validation.js';

class SetupProbeDto {
  @IsString()
  @IsNotEmpty()
  title: string;
}

@Controller('setup-probe')
class SetupProbeController {
  @Post()
  @Header('Set-Cookie', 'probe=redaction-check; HttpOnly')
  create(@Body() body: SetupProbeDto) {
    return body;
  }

  @Get('failure')
  fail() {
    throw new InternalServerErrorException('Internal diagnostic details');
  }

  @Get('throttle')
  throttle() {
    return { ok: true };
  }
}

describe('HTTP setup (e2e)', () => {
  let app: NestExpressApplication;
  let config: ConfigService<Env, true>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [SetupProbeController],
    })
      .overrideProvider(getDataSourceToken())
      .useValue(new DataSource({ type: 'postgres' }))
      .compile();

    app = module.createNestApplication<NestExpressApplication>();
    config = app.get(ConfigService);
    setupApp(app, config);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('allows cross-origin JSON POSTs and the request ID header from a configured origin', async () => {
    const origin = 'http://localhost:5173';
    const server = request(app.getHttpServer());

    await server
      .options('/api/v1/setup-probe')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,x-request-id')
      .expect('Access-Control-Allow-Origin', origin)
      .expect('Access-Control-Allow-Methods', /\bPOST\b/)
      .expect('Access-Control-Allow-Headers', /\bx-request-id\b/i)
      .expect('Access-Control-Allow-Credentials', 'true')
      .expect('X-Request-Id', /.+/)
      .expect(204);

    await server
      .post('/api/v1/setup-probe')
      .set('Origin', origin)
      .set('X-Request-Id', 'frontend-123')
      .send({ title: 'Setup probe' })
      .expect('Access-Control-Expose-Headers', 'x-request-id')
      .expect('X-Request-Id', 'frontend-123')
      .expect('Set-Cookie', /probe=redaction-check/)
      .expect(201, { title: 'Setup probe' });
  });

  it('omits the CORS allow-origin header for an unlisted origin', async () => {
    const response = await request(app.getHttpServer())
      .options('/api/v1/setup-probe')
      .set('Origin', 'https://unlisted.example')
      .set('Access-Control-Request-Method', 'POST');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns the error envelope for a body rejected by the global validation pipe', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/setup-probe')
      .send({ title: '', extra: true })
      .expect(400);

    expect(response.body).toMatchObject({
      success: false,
      statusCode: 400,
      requestId: response.headers['x-request-id'],
    });
    expect(response.body.message).toContain('title');
    expect(response.body.message).toContain('extra');
  });

  it('replaces an invalid request ID and omits the query string in a 404', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/missing?source=example')
      .set('X-Request-Id', 'invalid id')
      .expect('X-Request-Id', /^[a-f\d-]{36}$/)
      .expect(404);

    expect(response.body).toMatchObject({
      success: false,
      statusCode: 404,
      requestId: response.headers['x-request-id'],
      path: '/api/v1/missing',
      message: 'Cannot GET /api/v1/missing',
    });
  });

  it('hides an explicit HTTP 500 message in production', async () => {
    const nodeEnv = config.get('NODE_ENV', { infer: true });
    config.set('NODE_ENV', 'production');
    try {
      const response = await request(app.getHttpServer())
        .get('/api/v1/setup-probe/failure')
        .expect(500);

      expect(response.body).toMatchObject({
        success: false,
        statusCode: 500,
        message: 'Internal server error',
        requestId: response.headers['x-request-id'],
      });
    } finally {
      config.set('NODE_ENV', nodeEnv);
    }
  });

  it('enforces the configured request limit and preserves Retry-After', async () => {
    const server = request(app.getHttpServer());
    const path = '/api/v1/setup-probe/throttle';

    for (let attempt = 0; attempt < 3; attempt++) {
      await server.get(path).expect(200);
    }

    const response = await server
      .get(path)
      .expect('Retry-After', /^\d+$/)
      .expect(429);
    expect(response.body).toMatchObject({
      success: false,
      statusCode: 429,
      requestId: response.headers['x-request-id'],
    });
  });
});
