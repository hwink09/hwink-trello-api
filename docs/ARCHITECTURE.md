# Architecture

## Overview

The project uses a single deployable NestJS REST backend on Express. Business
capabilities should evolve as feature modules inside that modular monolith.
One deployable backend keeps releases and operations manageable for a small
team. The PostgreSQL integration supports transactions across
related records. Nest modules define provider ownership and access as features
grow.

## Current implementation

| Area            | Verified implementation                                                                                                                                                                                                                                         |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bootstrap       | [main.ts](../src/main.ts) creates the Express application, attaches the Pino logger, calls shared HTTP setup, enables shutdown hooks, and listens on the validated port. The default port is 8080.                                                              |
| Root wiring     | [AppModule](../src/app.module.ts) registers global configuration, PostgreSQL, logging, throttling, the exception filter, and the User, Auth, and Email modules.                                                                                                 |
| Environment     | [Zod schema](../src/config/env.validation.ts) validates and coerces configuration. The app and migration CLI share selection of `.env.dev` or `.env.prod`, with `.env` as a fallback. Process environment values take precedence. Test mode skips dotenv files. |
| HTTP setup      | [setupApp](../src/bootstrap/setup-app.ts) installs correlation IDs, credentialed CORS from validated origin lists, cookie parsing, the global validation pipe, and URI versioning. Auth resolves existing opaque Bearer sessions from PostgreSQL.               |
| Logging         | [Pino configuration](../src/config/logger/logger.module.ts) strips query strings from logged URLs and redacts credential headers, response cookies, and sensitive authentication fields including email links.                                                  |
| Correlation IDs | [Middleware](../src/core/middlewares/correlation-id.middleware.ts) accepts a valid `x-request-id` or generates a UUID. It sets the request ID and returns it in the response header. CORS exposes that header to allowed browser clients.                       |
| Throttling      | [Throttler configuration](../src/config/throttler/throttler.module.ts) reads a configurable TTL in milliseconds and request limit. The global guard uses default IP tracking and process-local storage.                                                         |
| Errors          | [AllExceptionsFilter](../src/core/filters/all-exceptions.filter.ts) preserves Nest HTTP statuses, uses 500 for other exceptions, logs server-side failures, and masks 5xx details in production responses.                                                      |

### Stack and integration status

These are the resolved versions in [pnpm-lock.yaml](../pnpm-lock.yaml) for the
ranges in [package.json](../package.json).

| Area                         | Version and status                                                                                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime and package manager  | Node.js 24 LTS is the target and Node 24 types are declared. The manifest leaves Node and pnpm versions unpinned. The pnpm lockfile and workspace configuration are present.                            |
| Framework and HTTP           | Nest core and Express adapter 12.6.3 with Express 5.3.0. Wired at bootstrap.                                                                                                                            |
| Language and modules         | TypeScript 6.0.3, native ESM, NodeNext resolution, ES2023 target, and legacy decorators with emitted metadata. See [tsconfig.json](../tsconfig.json) and [tsconfig.build.json](../tsconfig.build.json). |
| Configuration and validation | Nest Config 12.1.1 and Zod 4.6.7 for environment configuration. class-validator 0.15.1 and class-transformer 0.5.1 for the global DTO pipe.                                                             |
| Logging and throttling       | nestjs-pino 5.3.2 with Pino 10.4.0 and pino-http 11.0.0. Nest Throttler 6.8.0 is registered.                                                                                                            |
| Persistence                  | PostgreSQL 16 Compose service for development. `@nestjs/typeorm` 12.0.3, TypeORM 1.1.3, and pg 8.23.1 support the migrated identity tables and UUIDv7 defaults.                                         |
| API documentation            | `@nestjs/swagger` 12.1.3 serves Swagger UI and OpenAPI JSON in development. The public document describes the read-only Auth routes and excludes internal Email routes. |
| Email                        | Nodemailer 10 uses Gmail SMTP and validated sender configuration. Tests replace SMTP transport.                                                                                                         |
| Tests and code quality       | Vitest 4.1.12, Vite 8.4.0, Supertest 7.3.2, Oxlint 1.95.0, and Prettier 3.10.1 have repository configuration or scripts.                                                                                |
| Production integrations      | Shutdown hooks and Pino logging are wired. The Nest CLI exposes a deploy script and declares Mau tooling. Production deployment, health endpoints, and NestJS Observe have no implementation in source. |

## Directory structure

Current source-controlled application and test layout with the project docs.
Build output, installed packages, and local environment files are omitted.

```text
.
├── .agents/skills/
├── .claude/skills/
├── AGENTS.md
├── CLAUDE.md
├── README.md
├── docs/
│   ├── ARCHITECTURE.md
│   ├── PROJECT.md
│   └── ROADMAP.md
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── app/
│   │   ├── auth/
│   │   ├── email/
│   │   └── user/
│   ├── bootstrap/
│   │   ├── setup-app.ts
│   │   └── setup-swagger.ts
│   ├── config/
│   │   ├── env.files.ts
│   │   ├── env.validation.ts
│   │   ├── env.validation.spec.ts
│   │   ├── database/
│   │   │   ├── database.config.ts
│   │   │   ├── database.module.ts
│   │   │   ├── postgres-data-source.ts
│   │   │   ├── typeorm-config.service.ts
│   │   │   └── typeorm-config.service.spec.ts
│   │   ├── logger/
│   │   │   └── logger.module.ts
│   │   └── throttler/
│   │       └── throttler.module.ts
│   ├── core/
│   │   ├── decorators/
│   │   ├── filters/
│   │   │   └── all-exceptions.filter.ts
│   │   ├── guards/
│   │   └── middlewares/
│   │       └── correlation-id.middleware.ts
│   ├── database/
│   │   ├── data-source.ts
│   │   ├── migrations/
│   │   └── seeds/
│   ├── shared/
│   │   ├── constants/
│   │   │   └── correlation-id.ts
│   │   ├── entities/
│   │   │   └── base.entity.ts
│   │   ├── helpers/
│   │   │   └── api-error-response.ts
│   │   └── utils/
│   │       └── parse-env-origins.ts
│   └── swagger/
│       └── response-examples.ts
└── test/
    ├── app.e2e-spec.ts
    ├── auth-email.e2e-spec.ts
    └── database.integration-spec.ts
```

## Module design and boundaries

| Component      | Responsibility                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Module         | Own a feature's controllers, providers, and persistence registration. Export only providers needed by consumers.                                             |
| Controller     | Map HTTP inputs and outputs, validate input through DTOs or parameter pipes, and delegate to services.                                                       |
| Service        | Own business rules, resource-level permission checks for operations, and transaction coordination.                                                           |
| DTO            | Declare and validate input or describe deliberate response data. Keep DTOs separate from entities.                                                           |
| Entity         | Define a feature's persistent mappings and relationships.                                                                                                    |
| Repository     | Use an injected TypeORM repository directly in a service for straightforward queries. Extract a custom query provider when complexity or reuse justifies it. |
| Guard          | Screen requests for authentication, coarse permissions, or cross-cutting controls such as throttling.                                                        |
| Filter         | Convert HTTP failures to the shared error response and apply logging and masking policy.                                                                     |
| Middleware     | Handle request preprocessing such as correlation IDs.                                                                                                        |
| Shared utility | Provide reusable, business-agnostic constants or functions. Keep domain logic with its owner.                                                                |

Proposed module ownership follows [the product domain](PROJECT.md#core-domain-concepts).
User owns the user entity and lookup service. Auth owns session resolution and
the account, session, and verification mappings. Email owns delivery. The
future Next.js server owns sign-in, identity verification, and the rest of the
account lifecycle through Better Auth.
Workspaces own workspace membership and invitations. Boards own board visibility
and board access. Lists own board columns and their ordering. Cards own work
items and card operations. Keep labels, assignments, and comments with the
owning feature until their requirements justify independent modules.

Where one feature needs another's policy or data, call an explicit provider
exported by the owning module. Keep dependencies acyclic and repository access
with the feature responsible for the entity. Decide transaction boundaries for
cross-feature writes together with the affected module owners.

## HTTP request lifecycle and API conventions

1. Express runs correlation ID middleware before CORS and then cookie parsing
   when processing continues. An allowed preflight can finish at CORS, with a
   response request ID already set. Pino HTTP logging runs as Nest module middleware
   on requests that reach it.
2. Matched routes use the global throttler guard and then the global
   validation pipe for decorated DTO parameters. The pipe transforms values
   with implicit conversion, whitelists declared properties, and rejects
   non-whitelisted properties.
3. A matched controller handles the request. The global exception filter
   normalizes HTTP failures including validation, throttling, and unmatched routes.

The global prefix is `api` and URI versioning defaults to `1`, so a default
versioned route belongs under `/api/v1`. Use resource-oriented routing and
appropriate HTTP statuses. Validate path and query inputs explicitly and bound
collection requests when pagination is needed.

The [existing error helper](../src/shared/helpers/api-error-response.ts) emits
`success: false`, `statusCode`, `message`, `requestId`, `timestamp`, `path`,
and `error`. Array messages are joined into a string. The error path excludes
the query string. Guard-set headers such as `Retry-After` are preserved by the
filter. Return each endpoint's successful response according to its contract.

[Official NestJS request lifecycle](https://docs.nestjs.com/faq/request-lifecycle.md)

## Database architecture

[Development Compose](../docker-compose.dev.yml) describes a PostgreSQL 16
service and data volume. The app uses the validated `DB_HOST`, `DB_PORT`,
`DB_USERNAME`, `DB_PASSWORD`, and `DB_NAME` values to populate the `database`
namespace in the global `ConfigModule`. `DatabaseModule` injects this namespace
through `TypeOrmConfigService` and registers PostgreSQL through
`TypeOrmModule.forRootAsync()`. Startup waits for the connection and stops on
initialization failure with a diagnostic that omits the driver's connection
details. The existing Nest shutdown hooks close the data source.

Features own their `*.entity.ts` mappings and register repository providers with
`TypeOrmModule.forFeature()`. Register each entity class in the shared `entities`
list in `database.config.ts` so the application and CLI use the same metadata.
The standalone CLI data source validates the database subset of the same Zod
schema and discovers compiled migrations under `dist/database/migrations/`.
Both paths disable schema synchronization and automatic migrations. Apply schema
changes with the [migration workflow](../README.md#database-migrations).

The shared abstract `BaseEntity` provides a UUIDv7 primary key and `timestamptz`
columns for `created_at` and `updated_at`. A migration creates the PostgreSQL 16
compatible `generate_uuid_v7()` column default. UUIDv7 IDs carry a millisecond
timestamp prefix and random bits. Sort by an explicit timestamp or domain
ordering column when order within a millisecond matters. Extension installation
stays disabled at startup. [RFC 9562 UUIDv7 layout](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.7)

Use database constraints to enforce approved uniqueness and relationships.
Choose indexes for actual filter, join, and ordering patterns. Use parameterized
queries, bound result sizes, and avoid N+1 query patterns.

Use the TypeORM transactional manager for operations that must commit together.
Design the concurrency controls for card movement, list ordering, and membership
changes around their approved invariants. Keep transactions short and verify
conflicting writes against PostgreSQL. Schema details and the migration workflow
belong to their approved implementation phases.

## Shared authentication schema

The user and authentication entities use singular table names, snake_case
columns, and inherited UUIDv7 `id`, `created_at`, and `updated_at` fields.
Both applications will use the same PostgreSQL database and schema.

| Table          | Fields and constraints                                                                                                                                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `user`         | `name`, unique `email`, `email_verified` defaulting to false, nullable `image`, and `role` using the `admin` and `client` enum with a `client` default.                                                                                                      |
| `account`      | `user_id` refers to `user.id` with delete cascade and an index. The `provider_id` and `account_id` pair is unique. `password`, `access_token`, `refresh_token`, `access_token_expires_at`, `refresh_token_expires_at`, `scope`, and `id_token` are nullable. |
| `session`      | `user_id` refers to `user.id` with delete cascade. `token` is unique. `user_id` and `expires_at` are indexed. `ip_address` and `user_agent` are nullable.                                                                                                    |
| `verification` | Indexed `identifier`, `value`, and `expires_at`.                                                                                                                                                                                                             |

### Next.js Better Auth configuration

Configure `modelName` for the singular tables and map the following properties
through `fields`. Properties whose database names already match can keep the
default mapping.

| Models       | Logical property → PostgreSQL column                                                                                                                                                                                                                                               |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All four     | `createdAt` → `created_at`, `updatedAt` → `updated_at`                                                                                                                                                                                                                             |
| User         | `emailVerified` → `email_verified`                                                                                                                                                                                                                                                 |
| Account      | `userId` → `user_id`, `accountId` → `account_id`, `providerId` → `provider_id`, `accessToken` → `access_token`, `refreshToken` → `refresh_token`, `accessTokenExpiresAt` → `access_token_expires_at`, `refreshTokenExpiresAt` → `refresh_token_expires_at`, `idToken` → `id_token` |
| Session      | `userId` → `user_id`, `expiresAt` → `expires_at`, `ipAddress` → `ip_address`, `userAgent` → `user_agent`                                                                                                                                                                           |
| Verification | `expiresAt` → `expires_at`                                                                                                                                                                                                                                                         |

Use `advanced.database.generateId: false` with an adapter that can return the
database-generated UUID from inserts. Declare `role` in `user.additionalFields`
with a default of `client` and `input: false`. Keep TypeORM migrations as the
schema authority. Verify the actual Better Auth adapter against these mappings,
the PostgreSQL enum, and database-generated IDs when the integration is built.
The current tests verify NestJS and PostgreSQL behavior.
[Better Auth database configuration](https://better-auth.com/docs/concepts/database)

The Next.js server must validate its own signed cookie before forwarding the
exact stored token as Bearer over the server-to-server connection. Use the
internal email endpoints for delivery with a server-only `INTERNAL_API_SECRET`
and links on a configured `CLIENT_URL` origin. Next.js owns token generation
and consumption and the redirect policy for those links.

The development seed creates User fixtures. To enable sign-in for a fixture,
the future integration must use its approved credential provisioning and
password hashing workflow to link a credential account to that existing user.

## Security architecture

Authenticate protected operations and authorize the requested resource within its
workspace and board. Scope queries and mutations to the caller's access and check
both source and destination where a write spans resources. Validate all external
input and return deliberate response fields. Keep credentials, tokens, and
sensitive payloads out of logs and retain production error masking.

Session resolution accepts a single Bearer header with an exact opaque token.
Missing, malformed, duplicate, or unrecognized credentials resolve as anonymous.
Cookie values are ignored. A parameterized query joins the session to its user
and requires a finite, future expiry before returning the user and expiration
time. Auth reads use `Cache-Control: no-store` and keep database and credential
details out of errors.

Feature modules import `AuthModule` to use `AuthGuard` or `RolesWithGuard`.
`AuthGuard` attaches the user and returns 401 if authentication fails.
`RolesWithGuard` runs authentication before `RolesGuard`, which uses method or
controller role metadata and returns 403 when the system role is insufficient.

The internal email guard compares fixed-length hashes with a timing-safe
comparison and rejects duplicate headers. Email delivery checks the link
against `CLIENT_URL` origins, requires HTTPS in production, escapes HTML
content, and masks SMTP diagnostics. The existing process-local throttler
limits each email route to 10 attempts per minute per IP. These routes are
server-to-server and omitted from Swagger.

## OpenAPI

[setupSwagger](../src/bootstrap/setup-swagger.ts) runs after shared HTTP setup
and mounts Swagger UI at `/docs` and OpenAPI JSON at `/docs-json` when
`NODE_ENV=development`. Production and test disable both routes. The document
retains the `/api/v1` prefix and URI version on public operations.

Use direct Swagger decorators on public controllers. Assign stable operation
IDs, describe the serialized responses, and keep examples grouped by feature
under [ResEx](../src/swagger/response-examples.ts). Reuse response DTOs with
`@ApiProperty` metadata. Use `@ApiPropertyOptional` only for fields that can
be omitted. Document nullable fields separately from whether they are required.
Apply `@ApiExcludeController()` to internal controllers.

Auth operations declare HTTP Bearer authentication with an anonymous
alternative. Their HTTP 200 schemas distinguish the authenticated and
unauthenticated bodies. Session metadata exposes only `expiresAt`, and a user
profile uses `UserResponseDto`. The Auth controller also documents
`Cache-Control: no-store`, throttling, and session lookup failures.

## Testing architecture

- [Unit config](../vitest.config.ts) runs `*.spec.ts` files with globals enabled.
  The [environment tests](../src/config/env.validation.spec.ts) cover defaults,
  origin normalization, and invalid values. Keep unit tests near implementation.
- [E2E config](../vitest.config.e2e.ts) supplies test-only environment values and
  collects `*.e2e-spec.ts` files. The [HTTP suite](../test/app.e2e-spec.ts) uses
  Nest testing utilities, `AppModule`, shared `setupApp`, and Supertest. Its
  test-only routes exercise CORS, request IDs, validation errors, production
  error masking, and throttling. The suite overrides the data source provider
  so its checks run without PostgreSQL.
- [Database integration config](../vitest.config.database.ts) uses dedicated
  `TEST_DB_*` settings with dotenv files skipped. The [database suite](../test/database.integration-spec.ts)
  uses the real `AppModule` connection and verifies UUIDv7, entity mappings,
  constraints, session deletion, migration rollback, and seed behavior.
- The [Auth and Email E2E suite](../test/auth-email.e2e-spec.ts) checks
  response shaping, guard order, roles, trusted links, and SMTP errors with a
  mocked transport. It requests Swagger UI and OpenAPI JSON, verifies both
  Auth response variants and internal route exclusion, and checks that the
  documentation routes are disabled in production and test.
- Use `pnpm test` and `pnpm test:e2e` for the respective suites. Use
  `pnpm build` and `pnpm lint` for the Nest build and type-aware Oxlint.
  Keep decorator metadata working when changing compilation or test setup.
- Extend coverage with focused service and authorization tests and client-visible
  E2E cases as features arrive. Use isolated PostgreSQL integration tests for
  feature migrations, constraints, and concurrent writes.

## Architectural decisions

| Status                | Decision and rationale                                                                                                                                                                                                                                               |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Established           | Keep the backend a modular monolith. One deployment keeps operations simple while Nest provider boundaries support independent features.                                                                                                                             |
| Established           | Retain NestJS on Express with native ESM and NodeNext. These are the existing runtime and compilation conventions.                                                                                                                                                   |
| Established           | Keep typed configuration and shared HTTP behavior at the application boundary. The same setup is reusable by runtime and E2E entry points.                                                                                                                           |
| Established           | Use PostgreSQL and TypeORM for relational constraints and transactions. Serve public API discovery through Swagger/OpenAPI in development. |
| Established           | Execute migrations explicitly from the compiled ESM build. Use a dedicated PostgreSQL database for integration tests.                                                                                                                                                |
| Established           | Organize business features under `src/app/` with feature-owned repositories and narrow provider exports.                                                                                                                                                             |
| Established           | Resolve database sessions in NestJS. The future Next.js Better Auth integration owns account and session lifecycle.                                                                                                                                                  |
| Open                  | Decide health and readiness behavior, deployment and proxy topology, rate-limit storage requirements, and production observability after operational needs are defined. Evaluate any queues, cache, event bus, or real-time transport against approved requirements. |
