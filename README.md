# Backoffice Kit

Backoffice Kit is a Next.js 15 admin dashboard starter focused on locale-first routing, multi-tenant RBAC, and server-heavy admin APIs.

## Features

- Locale-first App Router URLs (for example: `/en/...`, `/ko/...`, `/ja/...`)
- Multi-tenant authentication and RBAC patterns for admin and system admin roles
- Prisma + PostgreSQL data layer (migrations + seed)
- Typed frontend API client and React Query integration patterns
- Translation maintenance scripts and conventions

## Tech Stack

- Next.js App Router + React
- TypeScript (strict)
- Prisma + PostgreSQL
- Vitest
- ESLint + Prettier

## Prerequisites

- Node.js (LTS recommended)
- pnpm
- PostgreSQL (local via Docker Compose is the easiest)

## Quickstart (Local Development)

1. Install dependencies:

```bash
pnpm install
```

2. Start PostgreSQL:

```bash
docker compose up -d
```

3. Configure environment variables:

```bash
cp .env.example .env
```

Update values in `.env` as needed (see "Environment Setup").

4. Generate Prisma client, run migrations, seed baseline data:

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

5. Run the dev server:

```bash
pnpm dev
```

Open `http://localhost:3000`.

## Environment Setup

This repo includes example env files:

- `.env.example` (local development)
- `.env.production.example` (production reference)

For local development, copy `.env.example` to `.env` and set at least:

- `DATABASE_URL`: local Postgres connection string (matches `docker-compose.yml` defaults)
- `JWT_SECRET`: set a long, random value
- `ENCRYPTION_KEY`: set a 32-character value
- `SYSTEM_ADMIN_EMAIL` / `SYSTEM_ADMIN_PASSWORD`: used by the seed flow to create the initial admin

Note: avoid setting `NODE_ENV=development` when running `pnpm build` (use `NODE_ENV=production` or remove `NODE_ENV` from your local `.env`).

Do not commit real secret values. Keep `.env` local.

## Common Commands

```bash
pnpm dev
pnpm build
pnpm start

pnpm test
pnpm lint
pnpm typecheck

pnpm db:generate
pnpm db:migrate
pnpm db:seed

pnpm translations:check
pnpm translations:sync
```

## Project Structure

High-level map:

```text
docs/                  Project conventions and guides
lang/                  Translation payloads (en/ko/ja)
nginx/                 Reverse proxy config for production compose
prisma/                Prisma schema, migrations, and seed entry
scripts/               Translation and utility scripts
src/
  app/                 Routes, layouts, API handlers
  components/          UI and feature components
  hooks/               React Query and feature hooks
  i18n/                next-intl routing/request/navigation config
  lib/                 Shared domain and infra modules
  test/                Vitest suites
docker-compose.yml     Local PostgreSQL
docker-compose.production.yml  Production stack
```

## Docs

- `docs/api-patterns.md`
- `docs/api-client-guide.md`
- `docs/i18n-guide.md`
- `docs/code-style-guide.md`

## License

Apache-2.0. See `LICENSE`.
