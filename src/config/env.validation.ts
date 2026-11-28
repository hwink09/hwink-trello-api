import { z } from 'zod';
import { parseEnvOrigins } from '../shared/utils/parse-env-origins.js';

const corsOrigin = z.url({ protocol: /^https?$/ }).pipe(
  z
    .string()
    .regex(
      /^https?:\/\/[^/?#@\\]+\/?$/i,
      'Expected an HTTP(S) origin without credentials, path, query or fragment',
    )
    .transform((value) => new URL(value).origin),
);

const corsOrigins = z
  .string()
  .transform(parseEnvOrigins)
  .pipe(z.array(corsOrigin));
const port = z.coerce.number().int().min(1).max(65535);

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: port.default(8080),

  // CORS
  CLIENT_URL: corsOrigins.refine((origins) => origins.length > 0, {
    message: 'At least one origin is required',
  }),
  CORS_OTHER_URL: corsOrigins.default([]),

  // Database
  DB_HOST: z.string().trim().min(1),
  DB_PORT: port,
  DB_USERNAME: z.string().trim().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_NAME: z.string().trim().min(1),

  // Database Connection Pool
  DB_POOL_MAX: z.coerce.number().default(10),
  DB_POOL_MIN: z.coerce.number().default(2),
  DB_POOL_CONNECTION_TIMEOUT_MS: z.coerce.number().default(5000),
  DB_POOL_IDLE_TIMEOUT_MS: z.coerce.number().default(30000),

  // Throttler
  THROTTLE_TTL_MS: z.coerce
    .number()
    .int()
    .min(1)
    .max(2_147_483_647)
    .default(1000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(60),

  // Email (SMTP)
  SMTP_USER: z.email().optional(),
  SMTP_PASS: z.string().regex(/\S/, 'Expected an SMTP password').optional(),
  SMTP_FROM: z.email().optional(),

  // Internal API
  INTERNAL_API_SECRET: z
    .string()
    .regex(/^[A-Za-z0-9_-]{32,256}$/, 'Expected 32–256 base64url characters')
    .optional(),
});

const appEnvSchema = envSchema.superRefine((env, context) => {
  if (env.NODE_ENV === 'test') return;

  const required = [
    'SMTP_USER',
    'SMTP_PASS',
    'SMTP_FROM',
    'INTERNAL_API_SECRET',
  ] as const;
  for (const key of required) {
    if (!env[key])
      context.addIssue({ code: 'custom', path: [key], message: 'Required' });
  }
});

export type Env = z.infer<typeof appEnvSchema>;

const databaseEnvSchema = envSchema.pick({
  NODE_ENV: true,
  DB_HOST: true,
  DB_PORT: true,
  DB_USERNAME: true,
  DB_PASSWORD: true,
  DB_NAME: true,
});

export type DatabaseEnv = z.infer<typeof databaseEnvSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  return parseEnv(appEnvSchema, config);
}

export function validateDatabaseEnv(
  config: Record<string, unknown>,
): DatabaseEnv {
  return parseEnv(databaseEnvSchema, config);
}

function parseEnv<T>(schema: z.ZodType<T>, config: Record<string, unknown>): T {
  const parsed = schema.safeParse(config);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}
