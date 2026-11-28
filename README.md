<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ pnpm install
```

## Compile and run the project

For local development, copy `.env.example` to `.env.dev`. Fill in
`CLIENT_URL`, `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, and `DB_NAME`.
Set `SMTP_USER` to the Gmail login address, `SMTP_PASS` to its app password,
and `SMTP_FROM` to the account address or an authorized Gmail sender alias.
Set `INTERNAL_API_SECRET` to a randomly generated base64url secret between 32
and 256 characters. Share it only with the future Next.js server.
Use comma-separated HTTP(S) origins for `CLIENT_URL` and `CORS_OTHER_URL`.
Leave `CORS_OTHER_URL` empty if you do not need any extra origins.

Start the PostgreSQL 16 service before launching the app. The development
Compose service publishes port `5432`, so keep `DB_HOST=localhost` and
`DB_PORT=5432` when running the app on the host with this service.

```bash
docker compose --env-file .env.dev -f docker-compose.dev.yml up -d postgres
```

The app and migration CLI read `.env.dev` before `.env` in development and
`.env.prod` before `.env` in production. Process environment variables take
precedence over both files. Set `NODE_ENV=test` in the process to skip env
files. `start:prod` defaults `NODE_ENV` to `production` before loading the
application. When you launch the built app directly, set `NODE_ENV=production`
in the runtime environment.

Apply the [database migrations](#database-migrations) before starting the app.

```bash
# development
$ pnpm run start

# watch mode
$ pnpm run start:dev

# production mode
$ pnpm run build
$ pnpm run start:prod
```

## Database migrations

Run the scripts from the repository root. Use `pnpm typeorm --help` for direct
CLI usage. `create` and `generate` take a path under `src/database/migrations/`
with no extension. `create` writes a blank TypeScript migration for manual
edits and needs no database connection.
`generate` compares compiled feature entities with the configured database.
Register feature entity classes in the shared `entities` list in
`src/config/database/database.config.ts` so both Nest and the CLI use them.

```bash
pnpm migration:create src/database/migrations/AddFeature
```

To generate a migration from entity changes, use this command sequence.

```bash
pnpm build
pnpm migration:generate src/database/migrations/AddFeature
```

Review the resulting `up` and `down` methods. Build again after adding or
changing a migration so the CLI can discover it.

```bash
pnpm build
pnpm migration:show
pnpm migration:run
```

`show` lists applied and pending migrations and initializes the migration
history table when needed. `run` applies pending migrations. When a rollback
is needed, revert the last applied migration with `pnpm migration:revert`.
These three commands take no positional arguments and use
`dist/database/data-source.js` and the compiled migrations under
`dist/database/migrations/`.

Apply the migrations to a new database before using it. The initial migration
installs `generate_uuid_v7()`. The next migration creates `user`, `account`,
`session`, and `verification` with that default for their primary keys.

In production, ship the build and run `pnpm migration:show` and
`pnpm migration:run` as an explicit deployment step with `NODE_ENV=production`
and the target database settings. Production can use the prebuilt files and
runtime dependencies. Application startup leaves schema synchronization and
automatic migration execution disabled. See the
[TypeORM migration workflow](https://typeorm.io/docs/migrations/executing/).

## Swagger and OpenAPI

With `NODE_ENV=development`, the default port is 8080. Open the
[Swagger UI](http://localhost:8080/docs) or download the
[OpenAPI JSON](http://localhost:8080/docs-json). Both routes are disabled in
production and test. Public API routes retain the `/api/v1` prefix.

Use **Authorize** in Swagger UI with the exact opaque session token stored in
PostgreSQL. Swagger UI sends it as an HTTP Bearer credential. The three Auth
read endpoints also accept unauthenticated requests and document both HTTP 200
response variants.

Public endpoints use stable operation IDs, response schemas with
`@ApiProperty` metadata on response DTOs, and centralized `ResEx` examples
grouped by feature in [response-examples.ts](src/swagger/response-examples.ts).
See the [Phase 2 verification status](docs/ROADMAP.md#phase-2--users-session-authentication-and-email).

## Authentication and internal email

NestJS reads existing sessions from PostgreSQL. Next.js will use Better Auth
to manage registration, sign-in and sign-out, session issuance and revocation,
passwords, and email verification. See the
[shared table mappings and integration requirements](docs/ARCHITECTURE.md#shared-authentication-schema).

| Method | Route under `/api/v1`            | Result                                              |
| ------ | -------------------------------- | --------------------------------------------------- |
| GET    | `/auth/me`                       | Current user and authentication status              |
| GET    | `/auth/session`                  | Current user and session expiry for a valid session |
| GET    | `/auth/check`                    | Authentication status and a user or `null`          |
| POST   | `/internal/email/verification`   | Submit a verification email to Gmail SMTP           |
| POST   | `/internal/email/password-reset` | Submit a reset email to Gmail SMTP                  |

The read-only endpoints accept one `Authorization: Bearer <token>` header
with the exact stored opaque session token. They return HTTP 200 with
`authenticated: false` for absent, invalid, or expired sessions. Protected feature
routes can use `AuthGuard` and `RolesWithGuard` for HTTP 401 and 403 behavior.
Signed Better Auth cookie support is deferred to the Next.js integration.

Internal email calls require `x-internal-secret` and a JSON body with `to`,
`name`, and `url`. Use a URL whose origin is in `CLIENT_URL`, with HTTPS in
production. Each route allows 10 attempts per IP per minute. HTTP 200 with
`{ "success": true }` means SMTP accepted the message. SMTP rejection or
failure returns HTTP 502. Internal routes are excluded from OpenAPI.

## Development user seed

Build and migrate a dedicated development database first. Set
`NODE_ENV=development` explicitly in the current shell and pass the exact
authorized database name configured as `DB_NAME`.

```bash
NODE_ENV=development pnpm seed:users --database hwink_trello_dev
```

In PowerShell, set `$env:NODE_ENV = 'development'` before running the command.
The seed inserts one `admin` and four `client` user fixtures with verified
email addresses. Reruns preserve any row with an existing email. These users
need credentials provisioned by the future Next.js integration before sign-in.

## Run tests

```bash
# unit tests
$ pnpm run test

# e2e tests
$ pnpm run test:e2e

# test coverage
$ pnpm run test:cov
```

The unit and HTTP E2E suites run without PostgreSQL. For the integration
suite, provision a dedicated PostgreSQL database and apply migrations with
`pnpm build` and `pnpm migration:run` using that database as the target in
`DB_*`. Then supply `TEST_DB_HOST`, `TEST_DB_PORT`, `TEST_DB_USERNAME`,
`TEST_DB_PASSWORD`, and `TEST_DB_NAME` for the same database in the process
environment and run `pnpm test:db`. The suite verifies UUIDv7, mappings,
constraints, session lookup and deletion, migration rollback, and seed
idempotency. Schema rollback and fixture changes run inside transactions.
HTTP tests use mocked SMTP. The Auth and Email HTTP suite also checks the
served Swagger UI and JSON, both Auth response variants, and route availability
by environment. Test mode can run without SMTP configuration.

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ pnpm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

To add it to this project, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It installs `@nestjs/observe`, wires it into `AppModule` and `main.ts`, and writes the app key and secret into `.env`, which every `nest start` script (`start`, `start:dev`, `start:debug`) then loads. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand:

```bash
$ pnpm install @nestjs/observe
```

Then follow the [setup guide](https://docs.nestjs.com/observability/sdk) - it takes a single import and an app key.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
