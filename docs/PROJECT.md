# Project

## Product overview

hwink-trello is a proposed Trello-inspired collaboration product for small teams
and project leads who need a shared view of tasks, ownership, and progress. Work
often gets scattered across conversations and personal trackers. A shared board
should make it easy to see what needs attention, who is responsible, and how work
moves through a team's process.

This repository provides the REST backend. The product aims to let people
organize projects in workspaces, move tasks between stages, and collaborate
within clear access boundaries. Client interface design and delivery are outside
this repository's scope. The current implementation is described in
[Architecture](ARCHITECTURE.md#current-implementation).

## Core domain concepts

These concepts describe the proposed product vocabulary. Storage, cardinality,
and lifecycle details depend on approved use cases.

| Concept              | Proposed meaning                                                                                           |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| User                 | An account representing a person who participates in the product.                                          |
| Workspace            | A team's shared area for related boards and members.                                                       |
| Workspace membership | The relationship between a user and a workspace that can grant access or responsibilities.                 |
| Board                | A workspace project or workflow represented by ordered lists.                                              |
| Board membership     | A user-to-board relationship for board-specific access or participation, subject to the visibility policy. |
| List                 | An ordered column within a board, often representing a stage of work.                                      |
| Card                 | A work item that belongs to a list and has a position within it.                                           |
| Label                | A named classification applied to a card to help group or identify work.                                   |
| Card assignment      | A link between a card and an eligible user indicating responsibility.                                      |
| Comment              | A user's contribution to a discussion on a card.                                                           |
| Attachment           | A file or reference associated with a card.                                                                |
| Activity             | A record of an action involving a workspace, board, or its contents.                                       |
| Notification         | A message that draws a user's attention to a relevant event.                                               |

## Proposed MVP

- Register, sign in, and manage the current account through the Next.js server's Better Auth integration.
- Manage workspaces and their memberships using the agreed invitation and role policies.
- Manage boards and apply approved membership and visibility rules.
- Manage lists and cards, including ordering and movement within a board.
- Provide an approved subset of labels, assignments, and comments for basic collaboration.
- Apply resource permissions across workspace, board, list, card, and collaboration operations.

## Proposed future scope

Consider attachments, activity history, richer notifications, real-time
collaboration, search and advanced filtering, templates, automation, and
reporting after the core workflow is stable. The
[Roadmap](ROADMAP.md) proposes the sequence and approval points.

## Identity and system roles

The NestJS API serves user information, reads active PostgreSQL sessions,
enforces system roles, and delivers verification and password-reset emails
for the Next.js server. Next.js will own account registration, sign-in and
sign-out, password handling, session issuance and revocation, verification,
and account recovery through Better Auth.

The system roles are `admin` and `client`. New user rows default to
`client`. System roles apply across the API, and Phase 2 exposes no role
management endpoint. Workspace and board membership permissions have their own
future policies. See [Architecture](ARCHITECTURE.md#shared-authentication-schema).

## Business rules

- Every board belongs to a workspace, every list belongs to a board, and every
  card belongs to a list. Ownership and membership changes require authorization
  and must preserve valid access and resource relationships.
- Workspace membership is part of the access decision. Board visibility and
  membership determine which workspace users or guests can access a board once
  those policies are approved.
- Reads and writes require authorization for the target resource. A card or list
  operation must respect the containing board and workspace boundaries.
- A card move must authorize the source and destination and preserve valid
  membership, ordering, and parent-child relationships as one operation.
- Assignments and comments must respect board access and the eligibility rules
  adopted for the feature. Concurrent edits and membership changes must preserve
  the underlying business invariants.

## Non-functional requirements

| Area                            | Requirement                                                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Security                        | Protect accounts, credentials, and team data. Scope access to permitted resources.                                             |
| Maintainability and testability | Keep responsibilities clear. Verify business rules, failure paths, and access boundaries with focused tests.                   |
| Reliability and consistency     | Keep multi-step writes atomic and preserve valid relationships under retries and concurrent use.                               |
| API usability                   | Provide predictable REST contracts, validation feedback, and bounded collection responses.                                     |
| Observability                   | Support diagnosis through correlated structured logs and protect sensitive data in operational signals.                        |
| Performance                     | Keep common board and card operations responsive. Bound expensive work and use observed access patterns to guide optimization. |

## Open product decisions

The project owner needs to approve these decisions before the affected features are implemented.

| Decision                  | Questions to resolve                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------- |
| MVP boundaries            | Which account operations and collaboration features are essential for the first release?                 |
| Account lifecycle         | Which sign-in, recovery, and revocation policies will the Next.js integration use for the first release? |
| Workspace and board roles | Who can manage resources, change memberships, assign cards, or transfer ownership?                       |
| Board visibility          | Which board visibility levels and guest access rules are supported?                                      |
| Invitations               | Who can invite a member, how do they accept or decline, and when does the invitation expire?             |
| Ordering and movement     | What ordering guarantees do concurrent clients see? Are cross-board moves in scope?                      |
| Archive and deletion      | What can be archived, restored, or deleted, and what happens to related resources?                       |
| Real-time collaboration   | Which changes need live updates, who may receive them, and when should clients resynchronize?            |
