# Roadmap

This is a proposed development sequence for owner approval. Work in dependency
order and implement only approved scope. See [Project](PROJECT.md) for product
decisions and [Architecture](ARCHITECTURE.md) for implementation evidence.

| Status            | Meaning                                                                     |
| ----------------- | --------------------------------------------------------------------------- |
| Completed         | The phase deliverables are present and meet the listed acceptance criteria. |
| In progress       | Implementation of the phase is underway.                                    |
| Planned           | Work is proposed and execution is pending.                                  |
| Blocked           | An active phase cannot proceed until a named prerequisite is resolved.      |
| Requires approval | An owner decision is needed before implementation of the phase.             |

## Phase 0 — Project foundation

- **Status** — Completed. Bootstrap, shared HTTP infrastructure, test configuration,
  agent instructions, and project documentation are present.
- **Objective** — Provide a consistent application baseline and a shared development reference.
- **Deliverables** — Validated configuration, Pino logging, correlation IDs,
  CORS, validation, throttling, versioning, exception handling, Vitest and
  Supertest setup, and project and agent documentation.
- **Dependencies** — The repository and existing Node.js and pnpm tooling.
- **Acceptance criteria** — Runtime and E2E entry points share HTTP setup.
  Existing unit and E2E specifications cover configuration and baseline HTTP
  behavior. Project instructions link to product, architecture, and roadmap docs.

## Phase 1 — Database infrastructure

- **Status** — Completed for database infrastructure. Application connection,
  startup and shutdown, and the compiled ESM CLI were verified with an isolated
  PostgreSQL 19 instance. The PostgreSQL 16 Compose service remains unverified
  in that environment because Docker access was unavailable.
- **Objective** — Provide a reproducible PostgreSQL foundation for features.
- **Deliverables** — TypeORM connection through typed configuration and an
  explicit entity list, a shared UUIDv7 base entity, a migration that installs
  the ID generator, and an opt-in database integration suite.
- **Dependencies** — Phase 0 and isolated PostgreSQL for database integration checks.
- **Acceptance criteria** — The app connects to local PostgreSQL with validated
  configuration, closes the connection at shutdown, and leaves synchronization
  and automatic migrations disabled. Build, type check, type-aware lint, unit
  tests, HTTP E2E tests, and database integration tests passed. The CLI checks
  covered status, schema diff, and applying, reverting, and reapplying the
  UUIDv7 migration on isolated PostgreSQL. Generation and application of a
  business schema migration are deferred until the first business entity.

## Phase 2 — Authentication and users

- **Status** — Requires approval. Authentication and account policies are open.
- **Objective** — Establish a verified identity and account lifecycle.
- **Deliverables** — User persistence, registration, sign-in, approved session
  or token management, current-user operations, and account security controls.
- **Dependencies** — Phase 1 and owner approval of the authentication strategy
  and first-release account operations.
- **Acceptance criteria** — Approved account flows work against persistent data.
  Protected routes reject invalid credentials, sensitive values are excluded
  from responses and logs, and tests cover successful and denied operations.

## Phase 3 — Workspaces and membership

- **Status** — Requires approval. Workspace roles and invitation policy are open.
- **Objective** — Give authenticated users a shared workspace with controlled membership.
- **Deliverables** — Workspace management, membership changes, approved invitations,
  and workspace-level authorization.
- **Dependencies** — Phase 2 and approval of workspace ownership, roles, and invitation behavior.
- **Acceptance criteria** — Authorized users can perform approved workspace and
  membership operations. Tests verify that callers without permission are denied
  and that concurrent membership changes preserve the approved invariants.

## Phase 4 — Boards

- **Status** — Requires approval. Board visibility, roles, and membership rules are open.
- **Objective** — Allow teams to organize a workspace into boards with defined access.
- **Deliverables** — Board management, board permissions, and approved
  visibility and board membership flows.
- **Dependencies** — Phase 3 and owner approval of board visibility and permissions.
- **Acceptance criteria** — Boards remain scoped to their workspaces. Tests
  cover permitted and denied board operations across workspace and board access boundaries.

## Phase 5 — Lists and cards

- **Status** — Requires approval. Ordering, movement, archive, and deletion behavior are open.
- **Objective** — Deliver the board workflow for organizing and moving work.
- **Deliverables** — List and card management, ordering and movement, transactional
  writes, and concurrent update handling.
- **Dependencies** — Phase 4 and approved lifecycle, ordering, and movement policies.
- **Acceptance criteria** — Approved mutations enforce board access and valid
  parent relationships. Moving and reordering cards is atomic. PostgreSQL
  integration tests verify the expected result of conflicting writes.

## Phase 6 — Collaboration features

- **Status** — Requires approval. The MVP collaboration subset is open.
- **Objective** — Add the minimum collaboration needed for a team to coordinate work.
- **Deliverables** — Approved labels, card assignments, comments, or other
  collaboration capabilities in MVP scope.
- **Dependencies** — Phase 5 and agreement on collaboration scope and eligibility rules.
- **Acceptance criteria** — Each approved operation observes board permissions
  and relevant membership rules. Tests cover permitted changes and denied access.

## Phase 7 — Extended capabilities

- **Status** — Planned. Capabilities are candidates for later approval and prioritization.
- **Objective** — Extend the product where there is a demonstrated user need.
- **Deliverables** — Approved items from the future scope, such as attachments,
  activity history, notifications, real-time collaboration, and search.
- **Dependencies** — A stable core workflow and feature-specific approval.
  Any customer rollout depends on production readiness.
- **Acceptance criteria** — Each selected capability has an agreed contract,
  resource access rules, and coverage for its failure and consistency risks.

## Phase 8 — Production readiness

- **Status** — Planned. Baseline HTTP safeguards and graceful shutdown are present.
  Deployment validation and the rest of the production checks remain pending.
- **Objective** — Prepare the approved release scope for operation.
- **Deliverables** — Security and performance reviews, Swagger/OpenAPI,
  production observability and health checks, integration and E2E coverage,
  and deployment and migration procedures.
- **Dependencies** — The agreed release scope, deployment environment, and
  operational requirements. Start reviews and documentation during feature work.
  The release gate applies to the MVP even if Phase 7 is deferred.
- **Acceptance criteria** — Approved public routes have accurate API
  documentation. Release checks verify configuration, migration, startup,
  health, shutdown, and recovery procedures in a production-like environment.
  Integration and E2E tests cover critical flows, and review findings are resolved
  or explicitly accepted before rollout.
