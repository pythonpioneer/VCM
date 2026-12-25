# VCM

Vehicle inventory, custody and lifecycle management.

This is a pnpm + Turborepo monorepo:

- `apps/api` — Fastify API (health probes, database plugin, Swagger docs)
- `apps/web` — React + Vite web app
- `apps/mobile` — React Native + Expo mobile app (Expo Router)
- `packages/database` — Prisma schema and client
- `packages/shared` — shared types/contracts
- `packages/config` — shared TypeScript configs
- `infrastructure/docker` — local Postgres via Docker Compose

## Prerequisites

- Node.js 24 (`>=24 <25`)
- pnpm 10 (`>=10 <11`)
- Docker (for local Postgres)

## 1. Install dependencies

```bash
pnpm install
```

## 2. Start Postgres

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
```

This starts Postgres 17 on `localhost:5432` with:

- database: `vcm`
- user: `vcm`
- password: `vcm`

Check it is healthy:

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

Run everything (API + web + mobile):

```bash
pnpm dev
```

Or run a single app:

```bash
pnpm --filter @vcm/api dev
pnpm --filter @vcm/web dev
pnpm --filter @vcm/mobile start
```

- API: http://localhost:8000
- API docs (development only): http://localhost:8000/docs and http://localhost:8000/swagger
- Web: http://localhost:3000
- Mobile: Expo dev server (press `i` for iOS simulator, `a` for Android emulator, or scan the QR with Expo Go)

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

## API endpoints

| Method | Path         | Purpose                                                                |
| ------ | ------------ | ---------------------------------------------------------------------- |
| GET    | `/live`      | Liveness probe                                                         |
| GET    | `/health`    | Readiness probe (checks DB)                                            |
| GET    | `/ready`     | Readiness probe (checks DB)                                            |
| GET    | `/startup`   | Startup probe (checks DB)                                              |
| GET    | `/employees` | Lists employees ordered by code without `passwordHash` or `qrCode`     |
| POST   | `/login`     | Development stub: logs redacted login input and returns `{ received }` |

Authentication is not implemented yet: `/login` only logs redacted input, and `/employees` is unauthenticated. Keep these endpoints limited to local development until authentication and authorization are added.

## Database (Prisma)

The schema defines `Employee` and `Location` with an initial committed migration under `packages/database/prisma/migrations`.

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

`pnpm test` runs the API's Vitest suite (no running Postgres required; DB calls are mocked).

## Stopping services

```bash
docker compose -f infrastructure/docker/docker-compose.yml down
```

Add `-v` to also remove the Postgres volume/data.
