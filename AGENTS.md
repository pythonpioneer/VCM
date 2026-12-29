# AGENTS.md

## 1. Project Overview

This repository contains an independent MVP for a QR-driven Vehicle Custody and Lifecycle Management System, inspired by operational challenges that may exist in a pre-owned vehicle trading business.

The objective is to demonstrate the ability to design and deliver production-oriented software that replaces manual vehicle tracking, spreadsheets, repetitive data entry, and unstructured operational communication.

This project is an independent prototype. It is not an official Vutto/Fitstok Trading Pvt. Ltd. product.

Use fictional employees, locations, registration numbers, and operational data in development and demonstrations.

## 3. Technology Stack

### Repository

- pnpm workspaces
- Turborepo
- TypeScript
- Biome for formatting and linting.
- Docker Compose for local infrastructure

Use the repository's pinned package-manager version, Node.js version, and existing scripts. Do not silently upgrade tooling.

### Backend

- Node.js
- Fastify
- PostgreSQL
- Prisma ORM
- Pino structured logging
- TypeBox or Zod for runtime validation, following existing conventions
- OpenAPI documentation
- Vitest for unit and integration testing

### Mobile application

- React Native
- Expo and Expo Router
- TypeScript
- TanStack Query for server state
- React Hook Form and Zod for forms where appropriate
- Expo Camera for QR scanning
- Expo SecureStore for sensitive credentials
- Zustand only when shared client state is genuinely required

### Web application

- React.js and Vite
- TypeScript
- Tailwind CSS and accessible UI components
- TanStack Query
- React Router

> The web and mobile app contain the same things with similar ui (except later we will add admin control to the web section)

### AI assistant (out of scope for now)

- Existing Fastify API
- AI provider SDK or Vercel AI SDK, selected when implementing the feature
- A small, fast hosted language model suitable for page-specific assistance
- Streaming responses where supported
- No vector database, RAG pipeline, agent framework, or separate AI service unless requirements justify it

## 4. Target Repository Structure

Treat this as a target architecture, not a claim about existing files.

```text
.
├── apps/
│   ├── api/                    # Fastify backend
│   ├── mobile/                 # React Native + Expo
│   ├── site/                   # NextJS for SEO and Mobile/Web application distribution & docs
│   └── web/                    # ReactJS
│
├── packages/
│   ├── contracts/              # Shared API schemas and DTOs
│   └── config/                 # Shared configuration where appropriate
├── infrastructure/             # Docker Compose and infrastructure
├── AGENTS.md
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

- Keep Prisma schema, migrations, and database-specific code inside the API application initially.
- Shared packages must have clear ownership and package boundaries.
- Share platform-independent API contracts, validation schemas, and types where practical.
- Do not attempt to share React DOM components with React Native.
- Avoid importing application internals across workspace boundaries.
- Do not create packages merely to make the repository look sophisticated.

## 5. Product Domain

The MVP is designed around these proposed concepts:

- Employee
- Role and permission
- Vehicle
- Vehicle QR identifier
- Operational location
- Vehicle custody
- Vehicle lifecycle status
- Vehicle transfer
- Vehicle movement history
- Audit record

*Potential operational locations include:*

- Procurement point
- Yard
- Warehouse
- Workshop
- Store
- Customer

*Medium*

- Runner
- Logistic Service (porter)

These locations are configurable domain concepts, not verified company workflows. Avoid hardcoding business-specific locations into core logic when a simple database-backed model is sufficient.

### Proposed vehicle lifecycle

```text

After purchasing from Procurement point or Yard

The vehicle can be in custody of

  - warehouse
  - workshop
  - store
  - Logisitic service
  - Runner
  - Customer (sold)

At any particular point in time
```

This is a starting assumption. Keep lifecycle rules explicit and adjustable. Do not allow arbitrary status transitions without validating business rules.

### Vehcile movement possibility

- yard to warehouse
- procurement point to warehouse
- warehouse to another warehouse
- same warehouse to same warehouse (rare case but possible)
- warehouse to workshop (this might be same place but for mvp, we can consider this as different states)
- workshop to warehouse
- warehouse to store
- store to warehouse
- store to customer (for test driving)
- store to customer (sold)

> The movement may include runner, porter or none.

### Custody transfer

A custody transfer will happen in a sync manner for example warehouse to store.

*warehouse to store*
- The current vehicle state shows that
  - vehicle at warehouse-ggn, arrived at x time by y person from z location.
  - and admin can see the vehicle movement history (out of scope for now)
- the warehouse handler (who manages the vehicle entry and exit) will scan the vehicle qr code in (inward or outward secion).
- all data will be fetched and shown on the screen in this format (vehicle at warehouse-ggn, arrived at x time by y person from z location.)
- let's say the vehicle is moving outward from warehouse-ggn to store-ggn

- warehouse handler scans the qr in outward.
- if the warehouse handler wants then he can click picture of the vehicle and upload (max 5 per handover).
- and then scan the qr code of the runner.
- Choose destination location.
- outward request generated.
- now the runner will scan the qr code of the bike in picking/inward section and 
- now the custody moved to the runner.
- and now he can deliver the vehicle from one place to another.
- after reaching to the store-ggn, 
- the runner will scan the store-ggn vehicle handler qr code in outward or deliverd section
- and now the deliverd request has generated
- the vehicle handler can scan the qr code of the bike and
- then the custody transferred from the runner to the store-ggn.

> during the custody transfer (warehouse transferring custody to runner), the runner has to scan the qr code within 10 mins of the transfer request generation. (this way the transfer will always be smooth ans hassle free) 

### Another flow
Already implemented.

- warehouse handler scans the qr of the vehicle in outward.
- if the warehouse handler wants then he can click picture of the vehicle and upload (max 5 per handover).
- skip runner by choosing movement by logistic_service.
- Choose destination location.
- Outward request generated.
- after reaching to the destined location.
- the vehicle handler can scan the qr code of the bike and
- then the custody transferred from the from location to the destination location.

## Admin controls (optional right now, later implement)

- Admin can see and search vehicles
- Admin can check all the stages of vehicles
- There can be multiple admins (out of scope for the mvp)

## 6. MVP Scope

Prioritize a complete end-to-end workflow over a large collection of incomplete features.

### Core features

1. Employee authentication. (email + password, stateless with jwt)
2. Role-based access control.
3. Vehicle registration. (dummy registration number)
4. Unique vehicle identification. (procurement id)
5. QR code generation and scanning. (by the given procurement id) (vehicle number can be used to find the procurement id in case of missing qr code on the bike)
6. Vehicle details. (manually entered just after purchasing now (later will be fetched from the official apis))
7. Custody transfer between authorized employees and locations.
8. Transfer acceptance or rejection when the workflow requires it.
9. Vehicle lifecycle updates.
10. Complete movement and custody history.
11. Store vehicle image during vehicle movement. (1 image per movment for mvp, storing at cloudinary)

> Vehicle tracking should happen on server side (scan the qr and all tracking data fetched and updated)
> Also take a picture of the vehicle during movement (optional feature)

*Do not consider this for mvp v1*

12. Page-aware AI assistant.
13. Minimal operational dashboard where useful.

### Out of scope unless explicitly requested

- Payment processing.
- Customer-facing marketplace.
- Real vehicle valuation.
- Government database integrations.
- Insurance integrations.
- GPS-based live tracking.
- Background location tracking.
- Offline-first synchronization.
- Advanced analytics and forecasting.
- Automated procurement or refurbishment decisions.
- AI-powered autonomous operational actions.
- Multi-tenant SaaS architecture.

Do not build these features speculatively.

## 7. Backend Architecture

Maintain a feature-based modular monolith.

Suggested modules:

```text
apps/api/src/
├── modules/
│   ├── auth/
│   ├── employees/
│   ├── vehicles/
│   ├── locations/
│   ├── custody/
│   ├── lifecycle/
│   ├── dashboard/
│   └── assistant/
├── plugins/
├── lib/
├── config/
└── app.ts
```

Adapt this structure to the repository's existing conventions.

### Backend rules

- Keep route handlers thin.
- Put business rules in services or dedicated domain functions.
- Keep database operations in repositories or data-access functions where useful.
- Avoid creating repository classes or abstractions without a concrete benefit.
- Validate incoming requests at runtime.
- Compose reusable field validators from `packages/shared/validationSchema/fields.schema.ts` (imported via `@vcm/shared/validationSchema/fields`) instead of re-declaring field rules; add any missing reusable field there first.
- Use explicit response schemas where supported.
- Return consistent, meaningful HTTP errors.
- Do not expose stack traces or internal implementation details in production responses.
- Use centralized authentication and authorization hooks.
- Use request-scoped structured logging.
- Never log passwords, access tokens, refresh tokens, AI API keys, or unnecessary personal data.
- Keep health endpoints lightweight.
- Design graceful shutdown for HTTP connections and database clients.

### API conventions

- Use RESTful endpoints with consistent resource naming.
- Use UUIDs or another existing repository-standard identifier strategy.
- Validate pagination, filtering, sorting, and route parameters. (might not required in mvp)
- Do not return entire database records when only a subset is required.
- Keep API contracts compatible with mobile and web clients.
- Avoid breaking API changes without explicit approval.

## 8. PostgreSQL and Prisma

PostgreSQL is the source of truth for application state.

### Database rules

- Use database constraints for invariants that can be expressed reliably at the database level.
- Use foreign keys and appropriate indexes.
- Use unique constraints for vehicle identifiers and other unique business keys.
- Store timestamps consistently using UTC-compatible database types and conventions.
- Use Prisma migrations for schema changes.
- Review generated migrations before applying them.
- Do not modify previously applied migrations to rewrite history unless explicitly instructed.
- Do not reset or delete databases without explicit confirmation.
- Never use production credentials or real company data for development.
- Keep seed data fictional and deterministic where practical.
- Avoid N+1 queries and unnecessary database round trips.
- Do not hold database transactions open while waiting for external services, including AI providers.

### Suggested domain models

The exact schema must be designed from current requirements, but may include:

- Employee
- Role
- Permission
- Vehicle
- Location
- VehicleCustody
- VehicleTransfer
- VehicleMovement
- VehicleStatusHistory
- AuditLog

Avoid duplicating state without a clear consistency strategy. Distinguish current operational state from immutable historical records.

## 9. Vehicle Custody and Transfer Integrity

Vehicle custody is a critical business invariant.

### Rules

- A vehicle must not have multiple simultaneous active custodians unless an explicitly designed business rule permits it.
- A transfer must be authorized and validated against the vehicle's current state.
- Validate the initiating employee, current custody, destination, receiving employee, and transfer status as applicable.
- Use PostgreSQL transactions for state changes and associated history records.
- Protect against concurrent transfers using an appropriate locking, optimistic concurrency, or conditional-update strategy.
- Prefer atomic conditional updates when they clearly enforce the required invariant.
- Make transfer endpoints idempotent where retries could otherwise create duplicate operations.
- Record who initiated, accepted, rejected, or cancelled a transfer and when.
- Do not overwrite historical movement records.
- Do not silently delete audit history.
- Keep audit creation in the same transaction as the state change where consistency requires it.
- Never rely exclusively on frontend validation for custody or permission checks.

### Example transfer workflow

1. Employee scans the vehicle QR code.
2. Application fetches current vehicle details and custody.
3. Employee selects destination and receiving employee.
4. Backend validates permissions and current state.
5. Backend creates a pending transfer or completes it according to the configured workflow.
6. Receiving employee accepts or rejects when acceptance is required.
7. Current custody, location, and movement history are updated atomically.
8. The application reflects the resulting state.

Treat acceptance requirements as configurable product behavior, not an established company policy.

## 10. Authentication and Authorization

- Every protected API endpoint must authenticate the requester.
- Authorize actions on the backend using roles, permissions, and resource-level rules where appropriate.
- Do not trust employee IDs, roles, locations, or permissions supplied by the client.
- Use secure password hashing if implementing password-based authentication.
- Store mobile credentials in Expo SecureStore, not AsyncStorage.
- Use secure session or token lifecycle management consistent with the repository architecture.
- Handle token expiration, revocation, and logout correctly.
- Use HTTPS outside local development.
- Apply rate limits to authentication and AI endpoints when preparing deployment.
- Avoid exposing employee or vehicle information to unauthorized users.
- Use least-privilege permissions.

Example roles may include:

- ADMIN
- OPERATIONS_MANAGER
- WAREHOUSE_EMPLOYEE
- RUNNER
- WORKSHOP_EMPLOYEE
- SHOWROOM_EMPLOYEE
- VIEWER

These roles are illustrative. Keep role definitions and permission mappings explicit and adjustable.

## 11. React Native Application

The mobile application is the user-facing application for the MVP.

### Suggested screens

- Login
- Dashboard
- Vehicle registration
- QR scanner
- Vehicle details
- Initiate transfer
- Pending transfers
- Transfer acceptance or rejection
- Vehicle movement history
- Profile

### Mobile rules

- Keep screens focused on composition and presentation.
- Put reusable business-facing UI in feature components.
- Keep API requests in dedicated service functions or hooks.
- Use TanStack Query for server state, caching, invalidation, and mutations.
- Avoid duplicating server state in Zustand or local component state.
- Handle loading, empty, error, and permission-denied states.
- Provide explicit feedback for successful and failed operations.
- Make critical actions difficult to trigger accidentally.
- Use accessible labels, touch targets, and sufficient contrast.
- Handle camera permission denial gracefully.
- Never scan continuously after a successful QR detection unless explicitly required.
- Avoid duplicate QR-triggered requests.
- Validate QR content before processing it.
- Do not embed secrets, private API keys, or privileged credentials in the application bundle.
- Do not assume offline transfers are safe. Implement offline synchronization only with explicit conflict-resolution requirements.
- Keep the application usable on common Android devices and smaller screens.

### QR code rules

- Use opaque identifiers rather than encoding sensitive employee or vehicle data.
- Prefer a stable identifier or deep link that can be resolved by the authenticated backend.
- Validate identifiers server-side.
- Do not treat possession of a QR code as authorization.
- Do not expose sequential internal database IDs if that would enable enumeration.

## 12. React Web, with (Optional) Dashboard

The web application is secondary to the mobile MVP.

Potential features:

- Vehicle inventory overview.
- Vehicles by location and status.
- Pending custody transfers.
- Employee and location management.
- Vehicle movement history.
- Operational metrics.

Rules:

- Reuse backend APIs and shared contracts.
- Do not duplicate business logic in the frontend.
- Use responsive and accessible layouts.
- Avoid creating charts or metrics without a defined operational purpose.
- Do not delay the core mobile workflow to build an elaborate dashboard.

## 13. AI-Powered In-App Assistant (out of scope for now)

The assistant helps employees understand the current page and application workflows.

### Initial capabilities

- Explain the current page.
- Explain what actions are available.
- Provide step-by-step usage instructions.
- Answer follow-up questions.
- Explain common errors and recovery steps.
- Respond in simple language.
- Support additional languages when requested.

### Architecture

Mount the assistant once in the authenticated application layout. Pass the current route and minimal approved context to the backend.

Suggested backend module:

```text
assistant/
├── assistant.routes.ts
├── assistant.controller.ts
├── assistant.service.ts
├── assistant.schema.ts
├── assistant.prompts.ts
└── assistant.knowledge.ts
```

Suggested mobile feature:

```text
features/assistant/
├── components/
├── hooks/
├── services/
└── types/
```

Adapt to existing conventions rather than creating files mechanically.

### AI security and correctness

- Never call a paid AI provider directly from React Native with a secret API key.
- Authenticate the assistant endpoint.
- Validate request payloads and enforce input-size limits.
- Apply rate limits and usage limits where appropriate.
- Treat user input, retrieved content, and model output as untrusted.
- Do not expose confidential employee information or unrestricted vehicle data to the model.
- Send only the minimum context necessary to answer the question.
- Never allow model output to directly execute SQL, shell commands, API mutations, or vehicle transfers.
- Do not give the model unrestricted database access.
- Never let the assistant bypass role-based authorization.
- Do not invent policies, features, locations, or vehicle information.
- Instruct the assistant to acknowledge uncertainty when application knowledge is insufficient.
- Keep system prompts and application knowledge version-controlled where appropriate.
- Bound conversation history to control latency and cost.
- Handle provider timeouts, rate limits, unavailable services, and malformed responses.
- Do not log full conversations or sensitive context by default.
- Do not persist conversation history unless a retention requirement is explicitly defined.
- Treat streaming output as presentation data, not trusted executable content.
- If future tool calling is added, enforce server-side authorization and explicit confirmation for sensitive actions.

The initial assistant is informational only. RAG, vector databases, autonomous agents, and action execution are out of scope unless explicitly requested.

## 14. Error Handling and Observability

- Use structured logs with consistent fields.
- Use request IDs for correlation.
- Preserve useful error context without leaking sensitive information.
- Distinguish validation, authentication, authorization, conflict, not-found, and internal errors.
- Return actionable client-facing errors where appropriate.
- Handle PostgreSQL constraint and concurrency errors intentionally.
- Handle AI provider failures without breaking the rest of the application.
- Do not swallow errors silently.
- Avoid unnecessary logging of health checks or expected client failures.
- Never report a successful operation before the database transaction commits.

## 15. Testing Strategy

### Backend tests

Prioritize tests for:

- Vehicle registration.
- Unique vehicle identifiers.
- Authentication and authorization.
- Valid and invalid lifecycle transitions.
- Successful custody transfers.
- Concurrent transfer attempts.
- Duplicate request handling.
- Transfer cancellation and acceptance rules.
- Transaction rollback.
- Audit history creation.
- AI request validation and authorization.
- AI provider failure handling.

### Mobile tests

Prioritize tests for:

- QR parsing and duplicate-scan prevention.
- Form validation.
- Loading and error states.
- Permission handling.
- Transfer confirmation and feedback.
- Assistant page context.
- Conversation rendering and failure states.

### Testing rules

- Test behavior and business invariants, not implementation details.
- Do not use a production database for tests.
- Mock external AI calls in automated tests.
- Prefer integration tests for transactional and authorization behavior.
- Add regression tests when fixing meaningful bugs.
- Do not weaken tests merely to make a failing implementation pass.
- Do not claim that tests passed unless they were actually executed.
- Report skipped checks and the reason they could not run.

## 16. Monorepo and Turborepo Rules

- Use pnpm for dependency management.
- Use workspace dependencies with `workspace:*` where appropriate.
- Add dependencies to the correct workspace package.
- Avoid installing application-specific dependencies at the repository root.
- Keep root scripts limited to repository-wide orchestration and tooling.
- Use Turborepo for repository-wide build, lint, typecheck, and test orchestration where configured.
- Preserve correct task dependencies and cache behavior.
- Declare environment variables in Turborepo configuration when required for task execution or caching.
- Never include secret values in cache outputs or committed configuration.
- Do not disable caching globally to work around a configuration issue without understanding the cause.
- Do not modify the lockfile manually.
- Do not silently change pnpm workspace settings or Turbo pipeline definitions.
- Verify actual package names and scripts before running filtered commands.

Examples only; inspect the repository before using them:

```bash
pnpm install
pnpm turbo run build
pnpm turbo run lint
pnpm turbo run typecheck
pnpm turbo run test
pnpm --filter <package-name> <script>
```

Do not assume that every workspace implements every script.

## 17. Environment Variables and Secrets

- Keep environment-specific configuration close to the application that owns it.
- Use validated environment configuration in the backend.
- Commit `.env.example` files containing placeholders, never real secrets.
- Never commit `.env` files containing credentials.
- Do not expose database credentials or AI provider secrets through Expo public environment variables.
- Use public frontend configuration only for values intended to be distributed to clients.
- Keep database URLs, JWT secrets, refresh-token secrets, and AI provider keys server-side.
- Do not change deployment configuration without explicit approval.
- Do not print secret values while debugging.

Potential variables, subject to actual implementation:

```dotenv
DATABASE_URL=
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
AI_PROVIDER_API_KEY=
AI_MODEL=
API_BASE_URL=
```

Use names consistent with the actual repository and selected provider.

## 18. Docker and Deployment

The initial infrastructure should remain simple.

- Use Docker Compose for local PostgreSQL and required supporting infrastructure.
- Keep infrastructure configuration under a clear repository-level location.
- Persist local PostgreSQL data in named volumes where appropriate.
- Avoid exposing database ports publicly.
- Use health checks and dependency readiness where useful.
- Keep development and production configurations distinguishable.
- Do not introduce Kubernetes, distributed caches, message brokers, or multiple cloud services without an explicit requirement.
- Do not assume that an Expo application can be deployed identically to a web frontend.
- Document actual deployment requirements only after the deployment target is selected.

## 19. Coding Standards

- Use strict TypeScript where configured.
- Avoid `any`; prefer `unknown` with proper validation when types are genuinely unknown.
- Avoid non-null assertions unless the invariant is explicit and justified.
- Use descriptive names.
- Prefer early returns and straightforward control flow.
- Keep functions cohesive and reasonably small.
- Avoid unnecessary classes and design patterns.
- Avoid deeply nested conditionals.
- Use `async/await` consistently with the surrounding codebase.
- Do not leave unhandled promises.
- Avoid magic strings and duplicated business rules.
- Use comments to explain intent or non-obvious constraints, not obvious code.
- Keep public interfaces and shared contracts intentional.
- Do not add TODOs for critical unfinished behavior without communicating the limitation.
- Remove dead code introduced by the current change, but do not perform unrelated cleanup.
- Never introduce placeholder success responses that misrepresent incomplete functionality.

## 20. Git and Change Safety

- Inspect the current working tree before modifying files.
- Do not revert or overwrite unrelated user changes.
- Do not rewrite Git history.
- Do not run destructive Git commands without explicit confirmation.
- Do not commit or push changes unless explicitly requested.
- Do not create branches unless requested or required by the agreed workflow.
- Do not automatically resolve ambiguous merge conflicts by discarding one side.
- Do not modify generated artifacts unless the repository explicitly tracks them.
- Never expose credentials in commit messages, logs, screenshots, or examples.
- Keep changes focused and reviewable.

## 21. Agent Execution Workflow

For every implementation task:

1. Read the relevant instructions and inspect the current repository state.
2. Identify affected packages, files, scripts, and dependencies.
3. Confirm that the requested work fits the established architecture.
4. For substantial or ambiguous changes, explain the proposed approach before editing.
5. Ask for explicit confirmation before modifying unrelated files, changing architecture, adding significant dependencies, or performing destructive operations.
6. Implement the smallest coherent solution that satisfies the requirement.
7. Run targeted formatting, linting, type checking, and tests where available.
8. Run broader repository checks when the change crosses package boundaries.
9. Fix issues introduced by the change.
10. Report changed files, completed functionality, executed checks, and known limitations.

### Runtime and port management

- Check whether a development server is already running before starting another one.
- Avoid unnecessary duplicate servers and port conflicts.
- Track processes and ports started by the agent.
- Stop temporary servers, test processes, and watchers when they are no longer needed.
- Do not terminate unrelated user processes.
- Report any process that could not be stopped.
- Avoid long-running background processes unless explicitly needed.

### Communication rules

- Do not claim a file was modified unless it was actually modified.
- Do not claim a feature is complete if critical behavior is missing.
- Do not claim tests passed unless they were executed successfully.
- Clearly distinguish verified behavior from assumptions.
- Explain blockers and important trade-offs.
- Avoid unnecessary progress narration during small tasks.
- For significant work, provide a concise plan and final implementation summary.
- Never silently replace a user-selected technology with a different one.

## 22. MVP Completion Criteria

The MVP is considered ready for demonstration when:

- An employee can authenticate.
- An authorized employee can register a fictional vehicle.
- A unique QR identifier can be generated and scanned.
- Vehicle details can be retrieved through the authenticated API.
- A valid custody transfer can be initiated and completed.
- Unauthorized and conflicting transfers are rejected.
- Movement history is recorded correctly.
- During the vehicle custody changes user can upload the image of the bike. (can upload 5 images max per handover initiation)
- Critical database updates are transactional.
- The AI assistant can explain the current screen and answer follow-up questions.
- The assistant handles unavailable AI services gracefully.
- The application contains no exposed secrets or real company data.
- The repository has documented setup instructions.
- Relevant lint, type-check, and test commands have been executed or any blockers are explicitly documented.

A polished, reliable end-to-end workflow is preferred over a feature-heavy but incomplete prototype.

---

# Engineering Guidelines

## General Principles

- Write production-grade code.
- Always choose high performant code.
- Prefer simple, maintainable solutions (without losing performance)
- Avoid unnecessary abstractions.
- Do not introduce dependencies without justification.
- Follow existing architectural patterns.
- Do not duplicate existing functionality.
- Also follow `.prettierrc` and `linting rules`.

## Typescript

- Use strict TypeScript.
- Prefer explicit types for public interfaces.
- Avoid unnecessary type assertions.
- Handle null and undefined explicitly.
- Follow `tsconfig.json`.

## Code Quality

- Keep functions focused and small.
- Use meaningful variable and function names.
- Avoid deeply nested conditionals.
- Handle errors explicitly.
- Never silently swallow exceptions.
- Avoid premature optimization.
- Always write comments on functions, classes or any line of code that is little hard to infer that why is it written and what is written. Consider both kind of code.
- Prefer JS/TS/NODEJS comment styling for projects builds on this.
- If it is build using other languages then use that language styling.

## Before Making Changes

- Understand the existing implementation.
- Inspect related files and dependencies.
- Identify architectural implications.
- Do not modify unrelated code.
- Also see changes on git history and don't delete other agents changes.

## Concurrent File Modification Safety

- Before modifying any file, inspect its current state and check whether it has uncommitted changes or appear to be actively modified by another agent.
- Never overwrite, discard, revert, or silently replace changes made by another agent.
- If another agent appears to be actively editing a file you need to modify, pause work on that file and request explicit user confirmation before proceeding.
- Clearly communicate:
  1. The file path.
  2. Why a potential conflict was detected.
  3. What changes you intend to make.
  4. Whether your changes could conflict with existing work.
- Do not proceed with the conflicting modification until the user provides confirmation.
- Continue working on independent, non-conflicting tasks wherever possible.
- Reinspect the file immediately before applying changes after receiving confirmation.

## Testing

- Always prefer `tests.md`.
- Write tests for new functionality.
- Update existing tests when behavior changes.
- Cover edge cases and failure scenarios.
- Never remove tests just to make the test suite pass.

## Completion Requirements

- Run relevant tests.
- Run lint and type checks.
- Report files changed.
- Explain important architectural decisions.
- Mention anything not tested.
- Also update the documentation.

## Process and Port Management

- Every process started for development, testing, benchmarking, or debugging must have a clearly defined lifecycle.
- Never leave development servers, test servers, workers, or background processes running indefinitely.
- Always track processes started by the agent, including their PID, command, and listening port where applicable.
- After completing a task, stop all processes started by the agent unless the user explicitly requests that they remain running.
- Before starting a server, check whether the required port is already occupied.
- Never terminate processes that were not started by you without explicit user confirmation.
- Do not blindly kill processes using broad commands such as `killall node` or `pkill node`.
- Prefer graceful shutdown (SIGTERM) before using SIGKILL.
- Wait for process termination and verify that the port has been released.
- If a process cannot be terminated, report its PID, command, port, and reason instead of silently ignoring it.

### Testing

- Prefer test runners that automatically clean up resources.
- Ensure test servers, database connections, Redis connections, workers, and other resources are closed after tests.
- Use teardown hooks such as `after`, `afterAll`, or equivalent.
- Avoid detached/background execution unless necessary.
- If background execution is necessary, record the PID and provide a reliable cleanup mechanism.

> If rules clashes then choose the project's configuration files above `AGENTS.md`.


# Important rules

- Write whatever you do in a file (agents/agents.actions.desc.md).
- After each and every prompt.
- in this format:

```
## 1. <title>

<description in paragraphs>
or 
<description in bullet points or both> 
```
> max: 50-60 words
> if multiple major decisions involve then also write those with different title.
