# Repository instructions

## Project context

`hwink-trello-api` is the REST backend for a Trello-inspired collaboration product.
Build it as a single deployable modular monolith. Use source and tests to verify
which capabilities exist before relying on them.

## Context to load

- [Project](docs/PROJECT.md) for product scope, domain terms, and decisions affecting behavior.
- [Architecture](docs/ARCHITECTURE.md) for module boundaries, technical decisions, and current infrastructure.
- [Roadmap](docs/ROADMAP.md) for progress, dependencies, and work that needs approval.

Read the sections relevant to the task. Follow any applicable nested `AGENTS.md`.

## Technology constraints

- Target Node.js 24 LTS. Keep NestJS 12, Express, TypeScript 6, native ESM, and NodeNext.
- Use `.js` in relative TypeScript imports and `node:` for Node built-ins.
  Use `import type` for type-only symbols. Keep runtime imports for classes used
  by decorator metadata, including constructor injection and DTO validation.
- Use pnpm, Vitest, Supertest, Oxlint, and Prettier.
- Use Zod for environment validation and class-validator with class-transformer for request DTOs.
  Keep Pino for application and HTTP logging.
- Keep PostgreSQL and TypeORM as the persistence stack and Swagger/OpenAPI as the API documentation direction.
  Verify whether each integration is wired before using it.
- Check `package.json` and `pnpm-lock.yaml` for the versions and commands that apply.

## NestJS guidance

- Load the relevant installed NestJS skill and consult the chapter for the API in
  the [official NestJS documentation index](https://docs.nestjs.com/llms.txt).
- Prefer first-party NestJS integrations when they fit an approved requirement.
  Apply the repository's pnpm commands, layout, validation, logging, and HTTP
  conventions when upstream examples use other defaults.
- Use these module boundaries when skill examples show cross-feature repository
  access or a dedicated repository for every feature. Confirm pagination and
  deletion behavior from the feature contract before adopting example recipes.
- Treat scaffold and production recipes as optional examples. Require approval
  for new dependencies, adapter changes, authentication packages and strategy,
  schema strategy changes, or external telemetry. Skip NestJS Observe setup and
  linking prompts unless telemetry is in scope.
- Preserve upstream skills. Resolve project-specific conflicts here and surface
  conflicts that would change approved behavior, architecture, security, or data integrity.

## Architecture and coding

- Keep application setup in `src/bootstrap/`, infrastructure configuration in
  `src/config/`, cross-cutting HTTP components in `src/core/`, and reusable
  utilities without business ownership in `src/shared/`.
- Put new business features in `src/app/<feature>/` unless an approved design
  specifies another boundary. Export only the providers other modules need.
  Avoid circular imports and direct access to another feature's persistence.
- Keep controllers thin. Put business rules in services and persistence mappings
  in entities. Keep DTOs separate from entities and return deliberate API shapes.
- Use TypeORM repositories directly for straightforward persistence. Extract
  complex or reused queries when it improves readability or correctness.
- Prefer small, typed changes and reuse established patterns. Avoid `any`,
  unsafe casts, speculative abstractions, generic CRUD and repository layers,
  and changes to compiler strictness as part of unrelated work.

## HTTP, security, and data

- Preserve `/api/v1`, CORS allowlisting, correlation IDs, throttling, global DTO
  validation, and the existing exception filter and error payload.
- Validate body, query, and route inputs. Use resource-oriented routes, fitting
  status codes, and bounded pagination where needed.
- Document every new public endpoint in Swagger/OpenAPI with a stable operation
  ID, accurate response schemas, and relevant centralized `ResEx` examples.
  Exclude internal endpoints from public Swagger documentation.
- Enforce resource-level authorization for workspaces, boards, lists, and cards.
  Scope reads and writes to the caller's permitted resources.
- Use typed `ConfigService` and the existing Zod schema. Update `.env.example`
  for new configuration using safe placeholders. Keep secrets out of code,
  responses, documentation, and logs. Preserve log redaction, omit sensitive
  payloads and tokens, and keep production server errors masked.
- Apply schema changes through migrations and keep production schema
  synchronization disabled. Use parameterized queries, database constraints,
  and indexes justified by access patterns. Avoid N+1 queries.
- Use the transactional manager for writes that must succeed together. Handle
  concurrent membership changes and list or card ordering explicitly. Confirm
  archive, deletion, and ordering policies before encoding them in the schema.

## Workflow

1. Inspect relevant instructions, source, tests, configuration, and Git status.
2. Identify the affected behavior and boundaries. Ask when a missing decision materially
   affects behavior, architecture, security, or data integrity.
3. Make the smallest coherent change within scope. Preserve unrelated work.
4. Update relevant docs and tests. Use Vitest's `vi`, Nest testing utilities, and
   Supertest. Keep unit tests beside the code as `*.spec.ts` and E2E tests in
   `test/` as `*.e2e-spec.ts`. Cover meaningful failures and authorization
   boundaries where affected, with isolated test data and configuration.
5. Run applicable checks after verifying the scripts. Use `pnpm build`,
   `pnpm lint`, `pnpm test`, and `pnpm test:e2e` as appropriate. Run a TypeScript
   type check when needed and format changed files only unless broader formatting is requested.
6. Review the diff and report changes, checks actually run, assumptions, and limitations.

## Approval and scope

- Require explicit approval for dependency or tooling changes, stack replacements,
  security weakening, destructive database operations, or significant departures
  from the modular monolith. Examples include microservices, CQRS, and event sourcing.
- Keep unrelated refactoring out of scope. Commit, push, create branches or pull
  requests, rewrite history, or discard user changes only when explicitly requested.
  Use Conventional Commits when asked for commit messages.

## Definition of done

- Requested behavior and contracts are accounted for within the approved scope.
- Affected security and data integrity requirements are handled.
- Relevant tests and documentation reflect the change, applicable checks were run,
  and the final diff and remaining limitations were reviewed.
