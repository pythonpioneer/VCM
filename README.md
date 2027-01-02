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
- `infrastructure/prod` — production Docker Compose stack (API, web/nginx, Postgres, Redis, migrations)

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
COOKIE_SECURE=false
```

`SEED_DUMMY_EMPLOYEES` is optional (default `false`) and only permitted when `NODE_ENV=development`. `SEED_EMPLOYEE_PASSWORD` is required when seeding is enabled and must be at least 7 characters; the local `.env` contains a dev-only value. `COOKIE_SECURE` controls the `Secure` flag on auth cookies and defaults to `true` (fail-safe); local HTTP development and the compose local override set it to `false` explicitly, while production keeps `true` so cookies are HTTPS-only.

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

To create and apply a new development migration after editing `packages/database/prisma/schema.prisma`, name the migration explicitly:

```bash
DATABASE_URL=postgresql://vcm:vcm@localhost:5432/vcm pnpm --filter @vcm/database db:migrate --name <migration_name>
```

Generate or regenerate the Prisma client after schema or migration changes:

```bash
pnpm --filter @vcm/database db:generate
```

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

In development, mobile derives the API host from Expo's dev server host and uses `EXPO_PUBLIC_API_PORT` (keep it equal to the API `PORT`), so physical devices and emulators do not call their own localhost (Android emulator loopback maps to `10.0.2.2`). Set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` to override it for a custom host, staging, or production; it is required when no Expo dev host is available.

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

### Server and public URL configuration

Cross-app URLs are read from each app's `.env` file instead of being hardcoded in source; there are no localhost URL fallbacks in app code. Required URL values fail fast when missing or invalid: the site's three `NEXT_PUBLIC_*` URLs, the web `API_PROXY_TARGET` for dev/preview, and the mobile `EXPO_PUBLIC_API_URL` when no Expo dev host is available.

| Variable                   | App    | Purpose                                                                                    | Local value                  |
| -------------------------- | ------ | ------------------------------------------------------------------------------------------ | ---------------------------- |
| `NEXT_PUBLIC_SITE_URL`     | Site   | Canonical origin for metadata, Open Graph, sitemap, robots                                 | `http://localhost:3000`      |
| `NEXT_PUBLIC_WEB_APP_URL`  | Site   | Web app link shown across the site                                                         | `http://localhost:3001`      |
| `NEXT_PUBLIC_API_DOCS_URL` | Site   | API reference link (Scalar route on `apps/api`)                                            | `http://localhost:8000/docs` |
| `VITE_API_URL`             | Web    | Browser API base URL; empty uses the same-origin `/api` proxy                              | empty (`/api`)               |
| `API_PROXY_TARGET`         | Web    | Required dev/preview proxy target for `/api` requests (not used by production builds)      | `http://localhost:8000`      |
| `EXPO_PUBLIC_API_PORT`     | Mobile | API port used when deriving the URL from the Expo dev host (matches API `PORT`)            | `8000`                       |
| `EXPO_PUBLIC_API_URL`      | Mobile | API base URL; required without an Expo dev host or for production builds; empty derives it | empty (derived host)         |

When changing the API server URL or port, update the relevant app `.env` files together. Next.js and Vite inline their public URL values at build time, so rebuild `@vcm/site` and `@vcm/web` after changing them.

### Site mobile-app download

`apps/site` is a standalone public website and does not call the backend API. Its download page publishes the React Native Android build when one is available.

Place the APK at `apps/site/public/downloads/vcm-mobile.apk`, or set `MOBILE_APP_DOWNLOAD_URL` in `apps/site/.env` (or `.env.local`) to an absolute HTTPS URL:

```dotenv
MOBILE_APP_DOWNLOAD_URL=https://downloads.example.com/vcm-mobile.apk
```

When neither is present, the download page shows an availability notice instead of a broken link.

## Dummy data seeding (development only)

When `SEED_DUMMY_EMPLOYEES=true` and `NODE_ENV=development`, the API seeds dummy locations, employees, vehicles, and accepted custody history in one transaction before it starts listening. Seeding is idempotent: existing locations, employees, and vehicles are matched by unique code and never overwritten, so restarts and concurrent processes do not create duplicates or replace manual edits. Fixture handovers, movements, and status history are inserted only alongside newly seeded vehicles; existing vehicles keep their own custody history. If seeding fails (for example Postgres is unavailable), the error is logged and the API still starts so `/health` can report the database status. Env setup fails fast if seeding is enabled outside development or if the password is missing/too short.

Seeded locations: `PROC-GGN` (procurement point), `YARD-GGN` (yard), `WH-GGN` and `WH-NCR` (warehouses), `WS-GGN` (workshop), `ST-GGN` and `ST-NCR` (stores). Customer locations are operational data and are not seeded.

The 25 dummy employees are shown below (`1..4` expand to the numbered codes/emails in each row):

| Employee codes     | Emails                     | Role                 | Locations                                  |
| ------------------ | -------------------------- | -------------------- | ------------------------------------------ |
| `ADM-001`          | `admin@vcm.test`           | `ADMIN`              | `PROC-GGN`                                 |
| `OM-001`..`OM-004` | `ops.manager1..4@vcm.test` | `OPERATIONS_MANAGER` | `PROC-GGN`, `YARD-GGN`, `WH-GGN`, `ST-NCR` |
| `WH-001`..`WH-004` | `warehouse1..4@vcm.test`   | `WAREHOUSE_EMPLOYEE` | `WH-GGN` (2), `WH-NCR` (2)                 |
| `RN-001`..`RN-004` | `runner1..4@vcm.test`      | `RUNNER`             | none                                       |
| `WS-001`..`WS-004` | `workshop1..4@vcm.test`    | `WORKSHOP_EMPLOYEE`  | `WS-GGN`                                   |
| `SR-001`..`SR-004` | `showroom1..4@vcm.test`    | `SHOWROOM_EMPLOYEE`  | `ST-GGN` (2), `ST-NCR` (2)                 |
| `VW-001`..`VW-004` | `viewer1..4@vcm.test`      | `VIEWER`             | `PROC-GGN`, `YARD-GGN`, `WS-GGN`, `ST-NCR` |

Ten deterministic fictional vehicles (`VEH-0001`..`VEH-0010`, RC `HR26DUM1001`..`HR26DUM1010`) cover procured, in-inventory, under-repair, in-transit (assigned to runners with a fixed dropoff destination), and sold states. Non-procured vehicles have matching accepted handovers, movements, and status history so seeded runners can drop off their assigned vehicle and history screens show the full trail. Database constraints enforce non-sold custody exclusivity, sold vehicles having no custodian, uppercase alphanumeric RC numbers, and handover expiry matching the transport medium (`RUNNER` expires, `LOGISTIC_SERVICE` does not).

All dummy employees share the password from `SEED_EMPLOYEE_PASSWORD`, stored as an Argon2id hash (`node:crypto`) with a unique salt per employee. Passwords and hashes are never logged. Only fictional data belongs in this seed.

## Web and mobile access

Web (`apps/web`) and mobile (`apps/mobile`) share contracts from `packages/shared/contracts` and expose matching authenticated flows:

- `ADMIN`: employee directory with search/location filters, admin-only employee creation, vehicle inventory, custody dispatch/receive, and own profile.
- `OPERATIONS_MANAGER`: employee directory with search/location filters, vehicle inventory, custody dispatch/receive, and own profile.
- `WAREHOUSE_EMPLOYEE`, `WORKSHOP_EMPLOYEE`, `SHOWROOM_EMPLOYEE`: vehicle inventory scoped to their location, custody dispatch from their location and receive at their location, and own profile.
- `RUNNER`: custody hub showing the vehicle currently held, pickup acceptance, and dropoff requests; no vehicle list page.
- `VIEWER`: own profile only; no custody controls.

Web routes are `/login`, `/employees`, `/vehicles`, `/custody`, `/custody/dispatch`, `/custody/pickup`, `/custody/dropoff`, `/custody/receive`, and `/profile`. Mobile mirrors them under `/(app)/` (`/(app)/custody`, `/(app)/custody/dispatch`, etc.) with role-based redirects after sign-in: `ADMIN`/`OPERATIONS_MANAGER` land on `/employees`, runners and location employees on `/custody`, and `VIEWER` on `/profile`. Both authenticated apps show a profile avatar that opens `/profile` and a hamburger navigation drawer containing role-appropriate links (including **Custody** for every role with custody actions), appearance controls, and sign-out. Web sessions use HttpOnly cookies; mobile stores the session in Expo SecureStore and authenticates with bearer tokens. Sign-out clears local server state only after the API accepts logout.

`ADMIN`/`OPERATIONS_MANAGER` can generate QR codes from the web/mobile lists by selecting an employee, location, or vehicle (vehicles require a registration number). The UI calls `GET /qr/employees/:entityId`, `GET /qr/locations/:entityId`, or `GET /qr/vehicles/:registrationNumber` and renders the returned UUID payload as a scannable QR (manual ID copy/fallback included).

Custody screens on both apps integrate the existing `POST /custody/handovers`, `POST /custody/handovers/accept`, and `POST /custody/handovers/dropoff` endpoints with QR scanning plus manual vehicle UUID or RC-number entry and a manual UUID fallback for other QR fields (web: `getUserMedia` + `BarcodeDetector` where available; mobile: `expo-camera`). Registration (RC) numbers are normalized to uppercase and must be 3–50 ASCII letters and digits only across vehicle creation, history/QR lookups, and dispatch. Location employees identify runners by scanning the runner QR — only `ADMIN`/`OPERATIONS_MANAGER` sessions query the employee directory. All mutations require an explicit confirmation tap after scanning, stop the camera on the first detection, and surface server errors (including `410` expiry) without auto-retrying.

## API endpoints

| Method | Path                                                 | Purpose                                                                                                                                                       |
| ------ | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/live`                                              | Liveness probe                                                                                                                                                |
| GET    | `/health`                                            | Readiness probe (checks Postgres and Redis)                                                                                                                   |
| GET    | `/ready`                                             | Readiness probe (checks Postgres and Redis)                                                                                                                   |
| GET    | `/startup`                                           | Startup probe (checks Postgres and Redis)                                                                                                                     |
| POST   | `/auth/login`                                        | Authenticate with `identifier` and `password`; returns tokens and the employee summary                                                                        |
| POST   | `/auth/refresh`                                      | Rotate the refresh token via HttpOnly cookie (web) or JSON `refreshToken` body (mobile)                                                                       |
| POST   | `/auth/logout`                                       | Revoke the session refresh token                                                                                                                              |
| GET    | `/employees`                                         | Authenticated employee directory; supports `search`, `locationCode`, `locationName`; returns `{ employees, total }`                                           |
| GET    | `/employees/me`                                      | Current authenticated employee profile                                                                                                                        |
| POST   | `/employees`                                         | Create an employee with an active location (requires `ADMIN`)                                                                                                 |
| GET    | `/locations`                                         | List configured operational locations; returns `{ locations, total }`                                                                                         |
| GET    | `/vehicles`                                          | List vehicles with role/location scoping, search/filter/sort, and Redis caching                                                                               |
| POST   | `/vehicles`                                          | Register a vehicle; assigns it to the procurement location with no employee custodian                                                                         |
| GET    | `/vehicles/:vehicleId`                               | Get vehicle details (ADMIN/OPERATIONS_MANAGER)                                                                                                                |
| GET    | `/vehicles/registration/:registrationNumber/history` | Get vehicle custody history by alphanumeric RC number (case-insensitive)                                                                                      |
| GET    | `/vehicles/:vehicleId/qr`                            | Get vehicle QR payload (vehicle UUID); admin/OM only (compatibility route)                                                                                    |
| GET    | `/qr/vehicles/:entityId`                             | Get vehicle QR payload (vehicle UUID) for admin/OM                                                                                                            |
| GET    | `/qr/employees/:entityId`                            | Get employee QR payload (employee UUID) for admin/OM                                                                                                          |
| GET    | `/qr/locations/:entityId`                            | Get location QR payload (location UUID) for admin/OM                                                                                                          |
| GET    | `/custody/handovers/pending`                         | List live pending handovers visible to the recipient, scoped by role/location with enriched vehicle and party summaries                                       |
| POST   | `/custody/handovers`                                 | Location staff or admin/OM dispatch a vehicle by `vehicleId` or alphanumeric `registrationNumber` via runner or logistic service with an intended destination |
| POST   | `/custody/handovers/dropoff`                         | Runner scans the assigned destination location QR to create the runner→location handover                                                                      |
| POST   | `/custody/handovers/accept`                          | Runner or destination location staff/admin/OM scan the bike QR to accept custody                                                                              |

Protected endpoints require authentication and role permissions on the API; the frontends do not enforce access on their own.

Login identifiers resolve deterministically: email (case-insensitive) takes precedence over employee code (case-insensitive), then exact phone. Employee code, email, and phone are each unique in PostgreSQL (`phone` permits multiple `NULL`s). When an identifier matches an inactive employee, login fails instead of falling through to another matching employee.

### Employee caching

`GET /employees` uses Redis cache-aside with a 15-minute TTL per normalized filter combination (`search`, `locationCode`, `locationName`). Cache keys use the `employees:list:v1:` prefix. Creating an employee deletes all cached employee-list keys via `SCAN` + `DEL`, so the next request reloads from Postgres.

`GET /employees/me` uses Redis cache-aside with a 6-hour TTL per employee (`employees:me:v1:<employeeId>`). It is TTL-only for now because employee profiles are not editable yet; future admin profile/deactivation updates must invalidate the affected key. Redis read/write failures are logged and do not fail the request; stale profile data is bounded by the TTL.

## Custody transfer flow

QR payloads are entity UUIDs (no separate QR columns): vehicles use `Vehicle.id`, runners use `Employee.id`, and destinations use `Location.id`. `ADMIN`/`OPERATIONS_MANAGER` may initiate dispatch and accept location arrivals, but never act as a runner. Runners hold at most one vehicle at a time (enforced by a partial unique index).

Dispatch supports two transport media (`medium`, default `RUNNER`; if `runnerId` is supplied, `RUNNER` takes precedence over the other fields).

### Runner medium

1. Location staff initiate dispatch with the vehicle QR UUID or its alphanumeric RC number (`registrationNumber`), runner ID, and destination location ID. Exactly one vehicle identifier is required; the server resolves the RC inside the dispatch transaction. A pending `LOCATION → EMPLOYEE` handover is created and expires after 10 minutes; vehicle custody is unchanged.
2. The assigned runner scans the bike QR via `/custody/handovers/accept`. Custody moves to the runner, status becomes `IN_TRANSIT`, and a movement + status history row is written atomically.
3. At the destination, the runner scans the location QR via `/custody/handovers/dropoff`. The location must match the dispatch destination; a pending `EMPLOYEE → LOCATION` handover expires after 10 minutes.
4. Destination location staff (or admin/OM) accept by scanning the bike QR. Custody moves to the location and status derives from location type (`WAREHOUSE`/`YARD`/`STORE → IN_INVENTORY`, `WORKSHOP → UNDER_REPAIR`, `PROCUREMENT_POINT → PROCURED`).

### Logistic service medium

1. Location staff initiate dispatch with `medium: "LOGISTIC_SERVICE"`, destination location ID, and `logisticServiceVehicleNumber`. A pending `LOCATION → LOCATION` handover is created with `expiresAt: null`; the vehicle immediately becomes `IN_TRANSIT` (status history written atomically) while its current location remains the source until dropoff.
2. Destination location staff (or admin/OM) scan the bike QR via `/custody/handovers/accept`. There is no expiry or runner pickup/dropoff phase: custody moves to the destination location, status derives from location type, and movement + status history rows record the medium and logistic vehicle number.

Expired runner handovers are lazily marked `EXPIRED`; acceptance returns `410` and requires re-initiation. Logistic service handovers never expire. Handover lifecycle rows retain initiation/acceptance/expiry actors and timestamps; `vehicle_movements` and `vehicle_status_history` are immutable snapshots written atomically with custody changes.

### Pending handovers

`GET /custody/handovers/pending` returns live pending handovers with embedded vehicle, location, and employee summaries, ordered newest first. Visibility is restricted to the intended recipient: runners see only pickups assigned to them, location employees see only pending arrivals targeting their assigned location (runner dropoffs and logistics deliveries), and `ADMIN`/`OPERATIONS_MANAGER` see all live pending handovers. `VIEWER` is forbidden. Expired runner requests are excluded from the list while non-expiring logistics requests remain visible. The response is not cached.

Vehicle list cache entries (`vehicles:list:v1:*`) are invalidated after logistics dispatch marks a vehicle `IN_TRANSIT` and after any successful handover acceptance changes custody. Cache invalidation failures are logged without failing the custody operation.

## Database (Prisma)

The schema defines `Employee`, `Location`, `Vehicle`, `VehicleHandover`, `VehicleMovement`, and `VehicleStatusHistory` with committed Prisma migrations under `packages/database/prisma/migrations`. `Employee.phone` has a nullable unique index; applying the migration fails if existing rows contain duplicate phone numbers.

```bash
# Create and apply a new development migration after editing schema.prisma
DATABASE_URL=postgresql://vcm:vcm@localhost:5432/vcm pnpm --filter @vcm/database db:migrate --name <migration_name>

# Apply committed migrations to an existing database
DATABASE_URL=postgresql://vcm:vcm@localhost:5432/vcm pnpm --filter @vcm/database db:migrate:deploy

# Generate or regenerate the Prisma client
pnpm --filter @vcm/database db:generate

# Validate the Prisma schema
pnpm --filter @vcm/database db:validate

# Open Prisma Studio
DATABASE_URL=postgresql://vcm:vcm@localhost:5432/vcm pnpm --filter @vcm/database db:studio
```

`db:migrate` creates and applies development migrations; use `db:migrate:deploy` for an existing migration history. Prisma CLI commands read `DATABASE_URL` from the environment (or `apps/api/.env` via `packages/database/prisma7.config.ts`).

## Validation schemas

Reusable field validators live in `packages/shared/validationSchema/fields.schema.ts` and are imported as `@vcm/shared/validationSchema/fields`. Module schemas must compose these fields instead of re-declaring field rules.

- Add new reusable fields or field constraints to `fields.schema.ts` and reuse them across modules.
- Keep module-local schemas for enums, relations, and composition (for example `EmployeeRole`).
- Coordinate password policy changes in `fields.password` with auth and seed configuration.
- `fields.registrationNumber` and `fields.nullableRegistrationNumber` enforce 3–50 ASCII alphanumeric characters (`^[A-Za-z0-9]+$`). Use the shared `normalizeRegistrationNumber` helper to trim, uppercase, and reject non-alphanumeric RC input consistently in API, web, and mobile.

## Quality checks

```bash
pnpm typecheck
pnpm test
pnpm check
pnpm lint
```

`pnpm test` runs the workspace Vitest suites (API, site, shared, web, and mobile). API tests mock database and Redis calls and do not require running Postgres or Redis. Individual suites can be run with `pnpm --filter <package> test`.

## Production Docker setup

`infrastructure/prod` builds the API and web images, serves the web app through nginx, proxies the API on its own subdomain, and runs Prisma migrations before the API starts.

```bash
cd infrastructure/prod
cp .env.example .env
cp .env.production.example .env.production
# Fill in real passwords, domains, and secrets in both files.
```

Then deploy:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

- `migrate` applies `prisma migrate deploy` once and exits before `api` starts; `api` waits for PostgreSQL, Redis, and the migration.
- nginx templates `APP_DOMAIN` and `API_DOMAIN` from `.env`. TLS certificates are expected at `/etc/letsencrypt/live/<domain>/`, so issue them before first start:

```bash
docker compose -f docker-compose.prod.yml run --rm certbot certonly --webroot -w /var/www/certbot -d <APP_DOMAIN> -d <API_DOMAIN>
```

- The bundled web app calls the API through nginx on its own origin at `/api/...`, so browser sessions use first-party cookies without CORS. Keep `VITE_API_URL=/api` in `.env`. The API subdomain (`API_DOMAIN`) remains for mobile clients and direct API access. An absolute `VITE_API_URL` only works if the API also serves that origin; browser requests to `api.<domain>` from `app.<domain>` are treated as cross-origin.
- `VITE_API_URL` is baked into the web build at image build time; rebuild nginx after changing it.
- `COOKIE_SECURE` in `.env.production` sets the `Secure` auth-cookie flag explicitly: keep `true` for HTTPS deployments. The local verification override sets `COOKIE_SECURE=false` for plain HTTP.
- `SEED_DUMMY_EMPLOYEES` is intentionally development-only in env validation. Leave it `false` in `.env.production`; use the local verification override below when you need demo data.
- Never commit `infrastructure/prod/.env` or `.env.production`.

### Bootstrapping the first admin (one-time)

Production has no seeded employees, so the first `ADMIN` is created by an operator with a one-off command that ships in the API image. Run it from `/opt/vcm` on the EC2 host after a normal deploy has applied migrations and the stack is running. The script validates input with the shared contracts, hashes the password with the same Argon2id routine as login, refuses when any `ADMIN` already exists, and creates the initial location if its code is missing (`ADMIN` requires an operational location: `PROCUREMENT_POINT`, `YARD`, `WAREHOUSE`, `WORKSHOP`, or `STORE`).

Run it interactively from `/opt/vcm`; the CLI prompts twice for the password with echo disabled and refuses if the entries do not match, so the secret never appears in shell history or `.env.production`:

```bash
cd /opt/vcm
docker compose --env-file .env.production -f docker-compose.prod.yml \
  run --rm --no-deps \
  api node src/scripts/create-admin.ts \
  --code ADM-001 \
  --name 'Ops Admin' \
  --email 'admin@yourdomain.com' \
  --location-code 'WH-GGN' \
  --location-name 'Warehouse Gurugram' \
  --location-type WAREHOUSE
# Prompts: Admin password: / Confirm password:
```

The same command works locally from the repository root after pointing `DATABASE_URL` at a migrated database:

```bash
DATABASE_URL=postgresql://vcm:vcm@localhost:5432/vcm \
REDIS_URL=redis://localhost:6379 \
pnpm --filter @vcm/api create:admin \
  --code ADM-001 \
  --name 'Ops Admin' \
  --email 'admin@example.com' \
  --location-code 'WH-GGN' \
  --location-name 'Warehouse Gurugram' \
  --location-type WAREHOUSE
# Prompts: Admin password: / Confirm password:
```

- `--help` lists all flags. Non-secret inputs can also be supplied through the `ADMIN_*` environment variables (`ADMIN_EMPLOYEE_CODE`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_LOCATION_CODE`, `ADMIN_LOCATION_NAME`, `ADMIN_LOCATION_TYPE`, `ADMIN_DRY_RUN`); flags take precedence.
- Add `--dry-run` (or `-e ADMIN_DRY_RUN=true`) to validate and print what would be created without writing rows; the password prompt still appears.
- `--location-name` and `--location-type` are used only when `--location-code` does not exist yet; on later runs with an existing location they can be omitted.
- Optional `--phone` (or `ADMIN_PHONE`) is accepted. Output includes the target database host/name (never credentials) and the created employee/location summary.
- On success the employee list cache is invalidated so the admin appears in `GET /employees` immediately; if Redis is unreachable the cache expires within 15 minutes.
- Log in as that admin and create every other employee (non-admin roles) through the web/mobile UI or `POST /employees`. Multiple admins are out of scope, so the command refuses once an `ADMIN` exists.

For automation or CI, pipe the password on stdin and disable TTY allocation with `-T`; the CLI reads one value without prompting:

```bash
read -rsp 'Admin password: ' ADMIN_PW; echo
printf '%s' "$ADMIN_PW" | docker compose --env-file .env.production -f docker-compose.prod.yml \
  run --rm --no-deps -T \
  api node src/scripts/create-admin.ts \
  --code ADM-001 \
  --name 'Ops Admin' \
  --email 'admin@yourdomain.com' \
  --location-code 'WH-GGN'
unset ADMIN_PW
```

Passwords are never accepted as command-line options (`--password` is rejected).

To verify the full stack locally over plain HTTP without certificates or domains:

```bash
docker compose -f docker-compose.prod.yml -f docker-compose.local.yml up -d --build
# Web: http://localhost:8080  API health: http://localhost:8081/health
```

- The local override (`docker-compose.local.yml`) runs the API with `NODE_ENV=development`, enables idempotent dummy seeding using `SEED_EMPLOYEE_PASSWORD` from `.env` (min 8 characters), and sets `COOKIE_SECURE=false` so cookies work over HTTP.
- The web app calls the API through `http://localhost:8080/api/...`; `http://localhost:8081` remains available for direct API checks such as `/health`, `/docs`, and `/swagger`.
- Log in with seeded demo accounts (for example `admin@vcm.test`, `warehouse1@vcm.test`, `runner1@vcm.test`) using the `SEED_EMPLOYEE_PASSWORD` value. Seeding runs on every API start and skips existing rows.

Stop the stack with `docker compose -f docker-compose.prod.yml -f docker-compose.local.yml down`; add `-v` only if you want to delete the local compose database volumes.

## Stopping services

```bash
docker compose -f infrastructure/docker/docker-compose.yml down
```

Add `-v` to also remove the Postgres and Redis volumes/data.
