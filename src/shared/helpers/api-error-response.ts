export type ApiErrorPayload = {
  success: false;
  statusCode: number;
  message: string;
  error?: string;
  requestId: string;
  timestamp: string;
  path: string;
};

export type ApiErrorContext = {
  requestId: string;
  path: string;
};

export function buildApiErrorPayload(
  statusCode: number,
  message: string | string[],
  error: string | undefined,
  ctx: ApiErrorContext,
): ApiErrorPayload {
  return {
    success: false,
    statusCode,
    message: Array.isArray(message)
      ? message
          .map((item) => item.trim())
          .filter(Boolean)
          .join(' ')
      : message,
    requestId: ctx.requestId,
    timestamp: new Date().toISOString(),
    path: ctx.path,
    error: error ?? '',
  };
}

export function extractFromHttpExceptionBody(
  body: object,
  fallbackMessage: string,
) {
  const rawMessage = 'message' in body ? body.message : undefined;
  const message =
    typeof rawMessage === 'string' ||
    (Array.isArray(rawMessage) &&
      rawMessage.every((item) => typeof item === 'string'))
      ? rawMessage
      : fallbackMessage;
  const error =
    'error' in body && typeof body.error === 'string' ? body.error : undefined;
  return { message, error };
}
