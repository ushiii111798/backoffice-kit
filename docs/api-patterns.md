# API Structure and Code Patterns

## Overview

This document describes the API conventions used in Backoffice Kit.

## Directory Structure

```text
src/app/api/
|- auth/
|- admin/
|- tenants/
`- ...other domain endpoints
```

## Core Patterns

1. Use shared auth and error wrappers in every route handler.
2. Validate input early and return typed responses.
3. Keep tenant scoping explicit for tenant-bound resources.
4. Centralize integration logic in `src/lib` modules.

## Best Practices

- Use consistent response formatting.
- Log state-changing actions with activity metadata.
- Keep route files thin and move business logic to shared libs.

## Tenant Scoping and RBAC

### Tenant Rule

- `ADMIN` access is tenant-scoped. Admin endpoints must act within the current tenant.
- `SYSTEM_ADMIN` can operate across tenants, but routes should still make the scope explicit.

Practical rule of thumb: for tenant-bound resources, derive tenant context from the authenticated session, not from client input.

### RBAC Enforcement

- Use the shared auth wrapper to guard every handler (for example, `withAuth({ requiredRole: 'ADMIN' })`).
- Re-check permissions server-side before state changes, even if the UI is already role-gated.

```typescript
import { withAuth } from '@/lib/middleware'

export const POST = withAuth({ requiredRole: 'ADMIN' })(async (req) => {
  // Tenant context should come from the session.
  // Perform server-side checks before writes.
  return Response.json({ ok: true })
})
```

## Database Migrations and Seed

This kit ships with a fresh baseline Prisma migration and a seed flow.

```bash
# Generate Prisma client after schema changes
pnpm db:generate

# Apply migrations to a fresh or existing database
pnpm db:migrate

# Seed baseline data (first tenant/admin, RBAC defaults, etc)
pnpm db:seed
```

## Auth and 2FA Policy (High Level)

- Some accounts may be configured to require TOTP-based 2FA.
- Treat 2FA as part of the authentication policy, not a per-page UI toggle. Enforce it server-side.

## Reporting and Scheduler

- The reporting and scheduler framework is kept in the kit.
- No jobs are preconfigured. Add domain-specific jobs and report definitions in your app layer.
