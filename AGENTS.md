# PROJECT KNOWLEDGE BASE

**Generated:** 2026-02-20 15:53 KST
**Commit:** UNBORN (no commits yet)
**Branch:** main (unborn)

## OVERVIEW

Backoffice Kit: Next.js 15 admin dashboard with locale-first routing, multi-tenant RBAC, Prisma/PostgreSQL, and server-heavy admin APIs.
Core stack: Next App Router + React 19 + TypeScript strict mode + Vitest + Docker deploy with nginx.

## STRUCTURE

```text
./
|- docs/                  # Canonical local conventions, API/i18n style
|- lang/                  # Translation payloads (en/ko/ja)
|- nginx/                 # Reverse proxy config for production compose
|- prisma/                # Schema + migrations + seed entry
|- scripts/               # Translation and utility scripts
|- src/
|  |- app/                # Routes, layouts, API handlers
|  |- components/         # UI and feature components
|  |- hooks/              # React Query/auth/admin hooks
|  |- i18n/               # next-intl routing/request/navigation config
|  |- lib/                # Shared domain/infra/services
|  `- test/               # Vitest suites
|- docker-entrypoint.sh   # Optional migrate/seed gate at container start
`- docker-compose*.yml    # Local DB + production stack orchestration
```

## WHERE TO LOOK

| Task                        | Location                                                                | Notes                            |
| --------------------------- | ----------------------------------------------------------------------- | -------------------------------- |
| Locale routing behavior     | `src/middleware.ts`, `src/i18n/routing.ts`                              | Locale-first URL model           |
| App shell / redirects       | `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/[locale]/layout.tsx` | Root redirects to default locale |
| Admin API handlers          | `src/app/api/admin/**/route.ts`                                         | Keep handlers thin               |
| Auth/session/TOTP/SAML core | `src/lib/auth.ts`, `src/lib/totp.ts`, `src/lib/saml.ts`                 | Shared auth services             |
| Data layer and tenancy      | `src/lib/database.ts`, `src/lib/middleware.ts`                          | Session-derived tenant scope     |
| Query hooks and API client  | `src/hooks/*.ts`, `src/lib/api-client.ts`                               | Client data access pattern       |
| Scheduler/reporting         | `src/lib/scheduler/**`, `src/lib/reports/**`                            | Domain jobs and report templates |
| Tests                       | `src/test/*.test.ts`, `vitest.config.ts`                                | Node Vitest, route-level mocks   |

## CODE MAP

| Symbol                  | Type     | Location                  | Refs   | Role                         |
| ----------------------- | -------- | ------------------------- | ------ | ---------------------------- |
| `register`              | function | `src/instrumentation.ts`  | medium | Runtime startup hook         |
| `initializeApplication` | function | `src/lib/startup.ts`      | medium | Bootstraps infra/services    |
| `shutdownApplication`   | function | `src/lib/startup.ts`      | medium | Graceful shutdown path       |
| `authenticateUser`      | function | `src/lib/auth.ts`         | high   | Core credential/session auth |
| `getUserSessions`       | function | `src/lib/auth.ts`         | high   | Session management           |
| `apiClient`             | constant | `src/lib/api-client.ts`   | high   | Frontend request abstraction |
| `withAuth` usage        | pattern  | `src/app/api/**/route.ts` | high   | API access/rbac enforcement  |

## CONVENTIONS

- Locale prefix is mandatory for pages (`/[locale]/...`); `/` redirects to default locale.
- API route files stay orchestration-only; business logic belongs in `src/lib/**`.
- Tenant scoping comes from authenticated session context, not client payload fields.
- Responses use shared API response/error patterns (`apiSuccess`/`apiError`) and auth wrappers.
- TypeScript stays strict with explicit-any blocked by lint; unused vars must be `_`-prefixed.
- Formatting is Prettier-driven: no semicolons, single quotes, width 100.
- Tests run in Vitest (Node) and live in `src/test`.

## ANTI-PATTERNS (THIS PROJECT)

- Do not hardcode secrets, API keys, or credentials in source.
- Do not hardcode user-facing text; use translation keys in `lang/*.json`.
- Do not put domain write logic directly in page/component files.
- Do not bypass tenant/rbac checks on admin endpoints.
- Do not rely on deprecated global SAML metadata route when tenant-scoped route exists.
- Do not mutate React state directly.

## UNIQUE STYLES

- Locale-first App Router with segmented `(dashboard)` shell and separate admin layout.
- Heavy admin/system debug APIs under `src/app/api/admin/system/debug/**`.
- Shared infra concentration in `src/lib` (auth, db, scheduler, notifications, logging).
- Translation maintenance scripts are first-class workflow (`translations:*` scripts).

## COMMANDS

```bash
pnpm install
pnpm dev
pnpm build && pnpm start
pnpm test
pnpm lint && pnpm typecheck
pnpm db:generate && pnpm db:migrate && pnpm db:seed
pnpm translations:check && pnpm translations:sync
docker compose -f docker-compose.yml up -d
docker compose -f docker-compose.production.yml up --build
```

## NOTES

- Repository is currently unborn (`git status` shows no commits yet on main).
- No in-repo CI workflow directory was detected (`.github/workflows` absent).
- Production container startup behavior is env-gated by `SYS_CONFIG_DB_MIGRATION` and `SYS_CONFIG_DB_SEED`.
