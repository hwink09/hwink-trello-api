import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import type { Env } from '../../config/env.validation.js';
import {
  buildApiErrorPayload,
  extractFromHttpExceptionBody,
} from '../../shared/helpers/api-error-response.js';
import { CORRELATION_ID_HEADER } from '../../shared/constants/correlation-id.js';

@Catch()
@Injectable()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    @Inject(PinoLogger) private readonly logger: PinoLogger,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {
    this.logger.setContext(AllExceptionsFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost) {
    if (host.getType() !== 'http') return;

    const httpCtx = host.switchToHttp();
    const req = httpCtx.getRequest<Request>();
    const res = httpCtx.getResponse<Response>();

    const requestId = req.headers[CORRELATION_ID_HEADER];
    const ctx = {
      requestId: typeof requestId === 'string' ? requestId : '',
      path: req.originalUrl.split('?', 1)[0],
    };
    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const isServerError = statusCode >= 500;

    if (isServerError) {
      this.logger.error({
        msg: 'http.server_error',
        statusCode,
        ...ctx,
        error:
          exception instanceof Error ? exception.message : 'Unknown exception',
        stack: exception instanceof Error ? exception.stack : undefined,
      });
    }

    if (res.headersSent) {
      res.end();
      return;
    }

    const hideDetails =
      isServerError &&
      this.config.get('NODE_ENV', { infer: true }) === 'production';
    let message: string | string[] = 'Internal server error';
    let error: string | undefined = 'Internal Server Error';

    if (!hideDetails) {
      if (exception instanceof HttpException) {
        const response = exception.getResponse();
        ({ message, error } =
          typeof response === 'string'
            ? { message: response, error: undefined }
            : extractFromHttpExceptionBody(response, exception.message));
      } else if (exception instanceof Error) {
        message = exception.message;
      }
    }

    if (
      statusCode === HttpStatus.NOT_FOUND &&
      message === `Cannot ${req.method} ${req.originalUrl}`
    ) {
      message = `Cannot ${req.method} ${ctx.path}`;
    }

    res
      .status(statusCode)
      .json(buildApiErrorPayload(statusCode, message, error, ctx));
  }
}
