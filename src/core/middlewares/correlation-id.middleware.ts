import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { CORRELATION_ID_HEADER } from '../../shared/constants/correlation-id.js';

const requestIdPattern = /^[A-Za-z0-9._-]{1,128}$/;

export const correlationIdMiddleware: RequestHandler = (req, res, next) => {
  const existing = req.headers[CORRELATION_ID_HEADER];
  const requestId =
    typeof existing === 'string' && requestIdPattern.test(existing)
      ? existing
      : randomUUID();

  req.id = requestId;
  req.headers[CORRELATION_ID_HEADER] = requestId;
  res.setHeader(CORRELATION_ID_HEADER, requestId);

  next();
};
