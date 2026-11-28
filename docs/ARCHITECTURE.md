# Architecture

## Overview

The project uses a single deployable NestJS REST backend on Express. Business
capabilities should evolve as feature modules inside that modular monolith.
One deployable backend keeps releases and operations manageable for a small
team. The PostgreSQL integration supports transactions across
related records. Nest modules define provider ownership and access as features
grow.

## Current implementation

| Area            | Verified implementation                                                                                                                                                                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bootstrap       | [main.ts](../src/main.ts) creates the Express application, attaches the Pino logger, calls shared HTTP setup, enables shutdown hooks, and listens on the validated port. The default port is 8080.                                                                                   |
| Root wiring     | [AppModule](../src/app.module.ts) registers global configuration, PostgreSQL, logging, a throttling guard, and an exception filter. The app registers no controllers. The HTTP probe controller lives in the E2E suite.                                                              |
| Environment     | [Zod schema](../src/config/env.validation.ts) validates and coerces configuration. The app and migration CLI share selection of `.env.dev` or `.env.prod`, with `.env` as a fallback. Process environment values take precedence. Test mode skips dotenv files.                      |
| HTTP setup      | [setupApp](../src/bootstrap/setup-app.ts) installs correlation IDs, credentialed CORS from validated origin lists, cookie parsing, the global validation pipe, and URI versioning. Cookie parsing provides HTTP infrastructure. An authentication integration is pending.            |
| Logging         | [Pino configuration](../src/config/logger/logger.module.ts) uses pretty debug output in development and structured info logs otherwise. It strips query strings from logged request URLs and redacts authorization and cookie headers, request body passwords, and response cookies. |
| Correlation IDs | [Middleware](../src/core/middlewares/correlation-id.middleware.ts) accepts a valid `x-request-id` or generates a UUID. It sets the request ID and returns it in the response header. CORS exposes that header to allowed browser clients.                                            |
| Throttling      | [Throttler configuration](../src/config/throttler/throttler.module.ts) reads a configurable TTL in milliseconds and request limit. The global guard uses default IP tracking and process-local storage.                                                                              |
| Errors          | [AllExceptionsFilter](../src/core/filters/all-exceptions.filter.ts) preserves Nest HTTP statuses, uses 500 for other exceptions, logs server-side failures, and masks 5xx details in production responses.                                                                           |

### Stack and integration status

These are the resolved versions in [pnpm-lock.yaml](../pnpm-lock.yaml) for the
ranges in [package.json](../package.json).

| Area                         | Version and status                                                                                                                                                                                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime and package manager  | Node.js 24 LTS is the target and Node 24 types are declared. The manifest leaves Node and pnpm versions unpinned. The pnpm lockfile and workspace configuration are present.                                                                                         |
| Framework and HTTP           | Nest core and Express adapter 12.6.3 with Express 5.3.0. Wired at bootstrap.                                                                                                                                                                                         |
| Language and modules         | TypeScript 6.0.3, native ESM, NodeNext resolution, ES2023 target, and legacy decorators with emitted metadata. See [tsconfig.json](../tsconfig.json) and [tsconfig.build.json](../tsconfig.build.json).                                                              |
| Configuration and validation | Nest Config 12.1.1 and Zod 4.6.7 for environment configuration. class-validator 0.15.1 and class-transformer 0.5.1 for the global DTO pipe.                                                                                                                          |
| Logging and throttling       | nestjs-pino 5.3.2 with Pino 10.4.0 and pino-http 11.0.0. Nest Throttler 6.8.0 is registered.                                                                                                                                                                         |
| Persistence                  | PostgreSQL 16 Compose service for local development. `@nestjs/typeorm` 12.0.3, TypeORM 1.1.3, and pg 8.23.1 are wired at startup. The migration CLI uses the compiled data source and installs the UUIDv7 generator. Business mappings start with the first feature. |
| API documentation            | `@nestjs/swagger` 12.1.3 is declared and resolved. OpenAPI generation and serving are pending.                                                                                                                                                                       |
| Tests and code quality       | Vitest 4.1.12, Vite 8.4.0, Supertest 7.3.2, Oxlint 1.95.0, and Prettier 3.10.1 have repository configuration or scripts.                                                                                                                                             |
| Production integrations      | Shutdown hooks and Pino logging are wired. The Nest CLI exposes a deploy script and declares Mau tooling. Production deployment, health endpoints, and NestJS Observe have no implementation in source.                                                              |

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
│   ├── bootstrap/
│   │   └── setup-app.ts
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
│   │   ├── filters/
│   │   │   └── all-exceptions.filter.ts
│   │   └── middlewares/
│   │       └── correlation-id.middleware.ts
│   ├── database/
│   │   ├── data-source.ts
│   │   └── migrations/
│   └── shared/
│       ├── constants/
│       │   └── correlation-id.ts
│       ├── entities/
│       │   └── base.entity.ts
│       ├── helpers/
│       │   └── api-error-response.ts
│       └── utils/
│           └── parse-env-origins.ts
└── test/
    ├── app.e2e-spec.ts
    └── database.integration-spec.ts
```

The inspected local checkout also has empty directories at `src/app/`,
`src/config/app/`, `src/core/decorators/`, `src/core/guards/`, and
`src/swagger/`. Git does not track empty directories.

Proposed additions under `src/`. Create a directory when approved code needs it.

```text
src/
└── modules/
    ├── users/
    ├── auth/
    ├── workspaces/
    ├── boards/
    ├── lists/
    └── cards/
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
Users own account data and auth owns sign-in and identity verification.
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

## Security architecture

Authenticate protected operations and authorize the requested resource within its
workspace and board. Scope queries and mutations to the caller's access and check
both source and destination where a write spans resources. Validate all external
input and return deliberate response fields. Keep credentials, tokens, and
sensitive payloads out of logs and retain production error masking.

Authentication packages, JWT or session usage, cookie and token rotation policy,
and role enforcement design depend on the approved
[product decisions](PROJECT.md#open-product-decisions).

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
  uses the real `AppModule` connection, probes the migrated UUIDv7 function, and verifies
  the pool closes on `app.close()`.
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
| Established direction | Use PostgreSQL and TypeORM for relational constraints and transactions. Use Swagger/OpenAPI for API discovery when integrated.                                                                                                                                       |
| Established           | Execute migrations explicitly from the compiled ESM build. Use a dedicated PostgreSQL database for integration tests.                                                                                                                                                |
| Proposed              | Add feature modules under `src/modules/` as product scope is approved. Start with feature-owned repositories and narrow provider exports.                                                                                                                            |
| Open                  | Decide authentication and authorization implementation and OpenAPI exposure policy before the affected work.                                                                                                                                                         |
| Open                  | Decide health and readiness behavior, deployment and proxy topology, rate-limit storage requirements, and production observability after operational needs are defined. Evaluate any queues, cache, event bus, or real-time transport against approved requirements. |
