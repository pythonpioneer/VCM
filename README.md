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
```

If it is missing, copy it from the example and adjust:

```bash
cp apps/api/.env.example apps/api/.env
```

> Note: `.env.example` is a template and differs slightly from `.env` — keep the values above for local use.

## 4. Run the app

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

## API endpoints

| Method | Path       | Purpose                     |
| ------ | ---------- | --------------------------- |
| GET    | `/live`    | Liveness probe              |
| GET    | `/health`  | Readiness probe (checks DB) |
| GET    | `/ready`   | Readiness probe (checks DB) |
| GET    | `/startup` | Startup probe (checks DB)   |

## Database (Prisma)

The schema currently has no models. When you add models:

```bash
pnpm --filter @vcm/database db:generate
pnpm --filter @vcm/database db:migrate
pnpm --filter @vcm/database db:studio
```

Prisma reads `DATABASE_URL`; export it or create `packages/database/.env` when running Prisma CLI commands.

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
