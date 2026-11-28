import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IncomingMessage } from 'node:http';
import { LoggerModule } from 'nestjs-pino';
import type { StdSerializedResults } from 'pino-http';
import type { Env } from '../env.validation.js';

@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const isDev = config.get('NODE_ENV', { infer: true }) === 'development';
        return {
          pinoHttp: {
            level: isDev ? 'debug' : 'info',
            transport: isDev
              ? {
                  target: 'pino-pretty',
                  options: {
                    singleLine: true,
                    translateTime: 'SYS:standard',
                    ignore: 'pid,hostname',
                  },
                }
              : undefined,
            serializers: {
              req: (req: StdSerializedResults['req']) => ({
                ...req,
                url: req.url?.split('?', 1)[0],
                query: undefined,
              }),
            },
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers["proxy-authorization"]',
                'req.headers["x-internal-secret"]',
                'req.headers.cookie',
                'req.body.password',
                'req.body.token',
                'req.body.sessionToken',
                'req.body.accessToken',
                'req.body.refreshToken',
                'req.body.idToken',
                'req.body.url',
                'res.headers["set-cookie"]',
              ],
              censor: '[REDACTED]',
            },
            customProps: (req: IncomingMessage) => ({
              userId: (req as IncomingMessage & { user?: { id: string } }).user
                ?.id,
            }),
          },
        };
      },
    }),
  ],
  exports: [LoggerModule],
})
export class PinoLoggerModule {}
