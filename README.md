# VCM

Vehicle inventory, custody and lifecycle management.

This is a pnpm + Turborepo monorepo:

- `apps/api` — Fastify API (health probes, database/Redis plugins, Swagger docs)
- `apps/web` — React + Vite web app
- `apps/site` — Next.js public website (landing, docs, articles, mobile app download)
- `apps/mobile` — React Native + Expo mobile app (Expo Router)
- `packages/database` — Prisma schema and client
- `packages/shared` — shared types/contracts
- `packages/config` — shared TypeScript configs
- `infrastructure/docker` — local Postgres and Redis via Docker Compose

## Prerequisites

- Node.js 24 (`>=24 <25`)
- pnpm 10 (`>=10 <11`)
- Docker (for local Postgres and Redis)

## 1. Install dependencies

```bash
pnpm install
```

## 2. Start Postgres and Redis

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
```

This starts:

- Postgres 17 on `localhost:5432` with database `vcm`, user `vcm`, password `vcm`.
- Redis 8 on `localhost:6379` with append-only persistence.

At API startup, both dependencies are pinged once and their connection result is logged.

Check they are healthy:

```bash
docker compose -f infrastructure/docker/docker-compose.yml ps
```

## 3. Configure the API environment

A working `apps/api/.env` is already included for local development:

```dotenv
NODE_ENV=development
PORT=8000
HOST=0.0.0.0
SERVICE_NAME=vcm
SERVICE_VERSION=0.0.1
LOG_LEVEL=info
LOG_SAMPLE_RATE=1
DATABASE_URL=postgresql://vcm:vcm@localhost:5432/vcm
REDIS_URL=redis://localhost:6379
SEED_DUMMY_EMPLOYEES=true
SEED_EMPLOYEE_PASSWORD=<dev-only-password-min-7-chars>
```

`SEED_DUMMY_EMPLOYEES` is optional (default `false`) and only permitted when `NODE_ENV=development`. `SEED_EMPLOYEE_PASSWORD` is required when seeding is enabled and must be at least 7 characters; the local `.env` contains a dev-only value.

If `.env` is missing, copy it from the example and adjust:

```bash
cp apps/api/.env.example apps/api/.env
```

> Note: `.env.example` keeps seeding disabled and uses a placeholder password — enable it locally only for development.

## 4. Apply database migrations

With Postgres running, apply the committed Prisma migrations (the API does not run migrations automatically):

```bash
DATABASE_URL=postgresql://vcm:vcm@localhost:5432/vcm pnpm --filter @vcm/database db:migrate:deploy
```

If the generated Prisma client is missing, run `pnpm --filter @vcm/database db:generate` first.

## 5. Run the app

Run everything (API + web + site + mobile):

```bash
pnpm dev
```

Or run a single app:

```bash
pnpm --filter @vcm/api dev
pnpm --filter @vcm/web dev
pnpm --filter @vcm/site dev
pnpm --filter @vcm/mobile start
```

- API: http://localhost:8000
- API docs (development only): http://localhost:8000/docs and http://localhost:8000/swagger
- Site (Next.js): http://localhost:3000
- Web (Vite): http://localhost:3001
- Mobile: Expo dev server on http://localhost:3002 (press `i` for iOS simulator, `a` for Android emulator, or scan the QR with Expo Go)

In development, mobile derives the API host from Expo's dev server host and uses port `8000`, so physical devices and emulators do not call their own localhost (Android emulator loopback maps to `10.0.2.2`). Set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` to override it for a custom host, staging, or production.

### Development ports

Each app reads its local port from its own `.env` file (ignored by git):

| App    | `.env` file        | Default port |
| ------ | ------------------ | ------------ |
| API    | `apps/api/.env`    | `8000`       |
| Site   | `apps/site/.env`   | `3000`       |
| Web    | `apps/web/.env`    | `3001`       |
| Mobile | `apps/mobile/.env` | `3002`       |

If an app's `.env` is missing, copy its example file:

```bash
cp apps/site/.env.example apps/site/.env
cp apps/web/.env.example apps/web/.env
cp apps/mobile/.env.example apps/mobile/.env
```

`.env.example` files contain placeholders only; never commit `.env` files with secrets. Changing `PORT` in an app's `.env` changes the port used by its dev and start/preview scripts.

### Site mobile-app download

`apps/site` is a standalone public website and does not call the backend API. Its download page publishes the React Native Android build when one is available.

Place the APK at `apps/site/public/downloads/vcm-mobile.apk`, or set `MOBILE_APP_DOWNLOAD_URL` in `apps/site/.env` (or `.env.local`) to an absolute HTTPS URL:

```dotenv
MOBILE_APP_DOWNLOAD_URL=https://downloads.example.com/vcm-mobile.apk
```

When neither is present, the download page shows an availability notice instead of a broken link.

## Dummy data seeding (development only)

When `SEED_DUMMY_EMPLOYEES=true` and `NODE_ENV=development`, the API seeds dummy locations and employees before it starts listening. Seeding is idempotent: existing locations and employees are matched by unique code and never overwritten, so restarts and concurrent processes do not create duplicates. If seeding fails (for example Postgres is unavailable), the error is logged and the API still starts so `/health` can report the database status. Env setup fails fast if seeding is enabled outside development or if the password is missing/too short.

Seeded locations: `PROC-GGN` (procurement point), `YARD-GGN` (yard), `WH-GGN` and `WH-NCR` (warehouses), `WS-GGN` (workshop), `ST-GGN` and `ST-NCR` (stores). Customer locations are operational data and are not seeded.

| Employee code | Email                   | Role                 | Location |
| ------------- | ----------------------- | -------------------- | -------- |
| `ADM-001`     | `admin@vcm.test`        | `ADMIN`              | global   |
| `OM-001`      | `ops.manager1@vcm.test` | `OPERATIONS_MANAGER` | global   |
| `OM-002`      | `ops.manager2@vcm.test` | `OPERATIONS_MANAGER` | global   |
| `WH-001`      | `warehouse1@vcm.test`   | `WAREHOUSE_EMPLOYEE` | `WH-GGN` |
| `WH-002`      | `warehouse2@vcm.test`   | `WAREHOUSE_EMPLOYEE` | `WH-NCR` |
| `WS-001`      | `workshop1@vcm.test`    | `WORKSHOP_EMPLOYEE`  | `WS-GGN` |
| `WS-002`      | `workshop2@vcm.test`    | `WORKSHOP_EMPLOYEE`  | `WS-GGN` |
| `SH-001`      | `showroom1@vcm.test`    | `SHOWROOM_EMPLOYEE`  | `ST-GGN` |
| `SH-002`      | `showroom2@vcm.test`    | `SHOWROOM_EMPLOYEE`  | `ST-NCR` |
| `RN-001`      | `runner1@vcm.test`      | `RUNNER`             | global   |
| `RN-002`      | `runner2@vcm.test`      | `RUNNER`             | global   |
| `RN-003`      | `runner3@vcm.test`      | `RUNNER`             | global   |
| `RN-004`      | `runner4@vcm.test`      | `RUNNER`             | global   |

All dummy employees share the password from `SEED_EMPLOYEE_PASSWORD`, stored as an Argon2id hash (`node:crypto`) with a unique salt per employee. Passwords and hashes are never logged. Only fictional data belongs in this seed.

## Web and mobile access

Web (`apps/web`) and mobile (`apps/mobile`) share contracts from `packages/shared/contracts` and expose matching authenticated flows:

- `ADMIN`: employee directory with search/location filters, admin-only employee creation, and own profile.
- `OPERATIONS_MANAGER`: employee directory with search/location filters and own profile.
- `WAREHOUSE_EMPLOYEE`, `RUNNER`, `WORKSHOP_EMPLOYEE`, `SHOWROOM_EMPLOYEE`, `VIEWER`: own profile.

Web routes are `/login`, `/employees`, and `/profile`. Mobile uses `/login`, `/(app)/employees`, and `/(app)/profile` with role-based redirects after sign-in. Both authenticated apps show a profile avatar that opens `/profile` and a hamburger navigation drawer containing role-appropriate links, appearance controls, and sign-out. Web sessions use HttpOnly cookies; mobile stores the session in Expo SecureStore and authenticates with bearer tokens. Sign-out clears local server state only after the API accepts logout.

## API endpoints

| Method | Path                         | Purpose                                                                                                             |
| ------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| GET    | `/live`                      | Liveness probe                                                                                                      |
| GET    | `/health`                    | Readiness probe (checks Postgres and Redis)                                                                         |
| GET    | `/ready`                     | Readiness probe (checks Postgres and Redis)                                                                         |
| GET    | `/startup`                   | Startup probe (checks Postgres and Redis)                                                                           |
| POST   | `/auth/login`                | Authenticate with `identifier` and `password`; returns tokens and the employee summary                              |
| POST   | `/auth/refresh`              | Rotate the refresh token via HttpOnly cookie (web) or JSON `refreshToken` body (mobile)                             |
| POST   | `/auth/logout`               | Revoke the session refresh token                                                                                    |
| GET    | `/employees`                 | Authenticated employee directory; supports `search`, `locationCode`, `locationName`; returns `{ employees, total }` |
| GET    | `/employees/me`              | Current authenticated employee profile                                                                              |
| POST   | `/employees`                 | Create an employee with an active location (requires `ADMIN`)                                                       |
| GET    | `/locations`                 | List configured operational locations; returns `{ locations, total }`                                               |
| GET    | `/vehicles`                  | List vehicles with role/location scoping, search/filter/sort, and Redis caching                                     |
| POST   | `/vehicles`                  | Register a vehicle; assigns it to the procurement location with no employee custodian                               |
| GET    | `/vehicles/:vehicleId`       | Get vehicle details (ADMIN/OPERATIONS_MANAGER)                                                                      |
| GET    | `/vehicles/:vehicleId/qr`    | Get vehicle QR payload, which is the vehicle ID itself                                                              |
| POST   | `/custody/handovers`         | Location staff or admin/OM dispatch a vehicle via runner or logistic service with an intended destination           |
| POST   | `/custody/handovers/dropoff` | Runner scans the assigned destination location QR to create the runner→location handover                            |
| POST   | `/custody/handovers/accept`  | Runner or destination location staff/admin/OM scan the bike QR to accept custody                                    |

Protected endpoints require authentication and role permissions on the API; the frontends do not enforce access on their own.

Login identifiers resolve deterministically: email (case-insensitive) takes precedence over employee code (case-insensitive), then exact phone. Employee code, email, and phone are each unique in PostgreSQL (`phone` permits multiple `NULL`s). When an identifier matches an inactive employee, login fails instead of falling through to another matching employee.

### Employee caching

`GET /employees` uses Redis cache-aside with a 15-minute TTL per normalized filter combination (`search`, `locationCode`, `locationName`). Cache keys use the `employees:list:v1:` prefix. Creating an employee deletes all cached employee-list keys via `SCAN` + `DEL`, so the next request reloads from Postgres.

`GET /employees/me` uses Redis cache-aside with a 6-hour TTL per employee (`employees:me:v1:<employeeId>`). It is TTL-only for now because employee profiles are not editable yet; future admin profile/deactivation updates must invalidate the affected key. Redis read/write failures are logged and do not fail the request; stale profile data is bounded by the TTL.

## Custody transfer flow

QR payloads are entity UUIDs (no separate QR columns): vehicles use `Vehicle.id`, runners use `Employee.id`, and destinations use `Location.id`. `ADMIN`/`OPERATIONS_MANAGER` may initiate dispatch and accept location arrivals, but never act as a runner. Runners hold at most one vehicle at a time (enforced by a partial unique index).

Dispatch supports two transport media (`medium`, default `RUNNER`; if `runnerId` is supplied, `RUNNER` takes precedence over the other fields).

### Runner medium

1. Location staff initiate dispatch with vehicle ID, runner ID, and destination location ID. A pending `LOCATION → EMPLOYEE` handover is created and expires after 10 minutes; vehicle custody is unchanged.
2. The assigned runner scans the bike QR via `/custody/handovers/accept`. Custody moves to the runner, status becomes `IN_TRANSIT`, and a movement + status history row is written atomically.
3. At the destination, the runner scans the location QR via `/custody/handovers/dropoff`. The location must match the dispatch destination; a pending `EMPLOYEE → LOCATION` handover expires after 10 minutes.
4. Destination location staff (or admin/OM) accept by scanning the bike QR. Custody moves to the location and status derives from location type (`WAREHOUSE`/`YARD`/`STORE → IN_INVENTORY`, `WORKSHOP → UNDER_REPAIR`, `PROCUREMENT_POINT → PROCURED`).

### Logistic service medium

1. Location staff initiate dispatch with `medium: "LOGISTIC_SERVICE"`, destination location ID, and `logisticServiceVehicleNumber`. A pending `LOCATION → LOCATION` handover is created with `expiresAt: null`; the vehicle immediately becomes `IN_TRANSIT` (status history written atomically) while its current location remains the source until dropoff.
2. Destination location staff (or admin/OM) scan the bike QR via `/custody/handovers/accept`. There is no expiry or runner pickup/dropoff phase: custody moves to the destination location, status derives from location type, and movement + status history rows record the medium and logistic vehicle number.

Expired runner handovers are lazily marked `EXPIRED`; acceptance returns `410` and requires re-initiation. Logistic service handovers never expire. Handover lifecycle rows retain initiation/acceptance/expiry actors and timestamps; `vehicle_movements` and `vehicle_status_history` are immutable snapshots written atomically with custody changes.

Vehicle list cache entries (`vehicles:list:v1:*`) are invalidated after logistics dispatch marks a vehicle `IN_TRANSIT` and after any successful handover acceptance changes custody. Cache invalidation failures are logged without failing the custody operation.

## Database (Prisma)

The schema defines `Employee`, `Location`, `Vehicle`, `VehicleHandover`, `VehicleMovement`, and `VehicleStatusHistory` with committed Prisma migrations under `packages/database/prisma/migrations`. `Employee.phone` has a nullable unique index; applying the migration fails if existing rows contain duplicate phone numbers.

```bash
pnpm --filter @vcm/database db:generate
DATABASE_URL=postgresql://vcm:vcm@localhost:5432/vcm pnpm --filter @vcm/database db:migrate
pnpm --filter @vcm/database db:studio
```

`db:migrate` creates/applies development migrations; use `db:migrate:deploy` for an existing migration history. Prisma CLI commands read `DATABASE_URL` from the environment or `packages/database/.env`.

## Validation schemas

Reusable field validators live in `packages/shared/validationSchema/fields.schema.ts` and are imported as `@vcm/shared/validationSchema/fields`. Module schemas must compose these fields instead of re-declaring field rules.

- Add new reusable fields or field constraints to `fields.schema.ts` and reuse them across modules.
- Keep module-local schemas for enums, relations, and composition (for example `EmployeeRole`).
- Coordinate password policy changes in `fields.password` with auth and seed configuration.

## Quality checks

```bash
pnpm typecheck
pnpm test
pnpm check
pnpm lint
```

`pnpm test` runs the workspace Vitest suites (API, site, shared, web, and mobile). API tests mock database and Redis calls and do not require running Postgres or Redis. Individual suites can be run with `pnpm --filter <package> test`.

## Stopping services

```bash
docker compose -f infrastructure/docker/docker-compose.yml down
```

Add `-v` to also remove the Postgres and Redis volumes/data.
