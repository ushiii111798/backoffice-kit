# API ROUTE KNOWLEDGE BASE

## OVERVIEW

`src/app/api` contains HTTP route handlers only; business/domain work should flow into `src/lib/**`.

## STRUCTURE

```text
src/app/api/
|- auth/                     # Login/session/password-reset/saml/tenant discovery
|- admin/                    # Admin operations, debug, scheduler, reports
|- tenants/                  # Tenant-scoped user endpoints
`- user/                     # Current-user profile/totp endpoints
```

## WHERE TO LOOK

| Task                     | Location                                                          | Notes                                    |
| ------------------------ | ----------------------------------------------------------------- | ---------------------------------------- |
| Login/session lifecycle  | `src/app/api/auth/login/route.ts`, `src/app/api/auth/sessions/**` | Uses auth/session services               |
| SAML flows               | `src/app/api/auth/saml/**/route.ts`                               | Tenant-aware metadata/login/callback     |
| Tenant admin ops         | `src/app/api/admin/tenants/**/route.ts`                           | RBAC + tenant scoping required           |
| Scheduler debug controls | `src/app/api/admin/system/debug/scheduler/**/route.ts`            | Operationally sensitive endpoints        |
| Reporting APIs           | `src/app/api/admin/reports/**/route.ts`                           | Delegate execution to reporting services |

## CONVENTIONS

- Wrap handlers with shared auth middleware (for example `withAuth({ requiredRole: ... })`).
- Keep handlers thin: parse request, call service in `src/lib/**`, format response.
- Use shared response helpers (`apiSuccess`, `apiError`) for consistency.
- Derive tenant context from authenticated session, not request body/query fields.
- Re-check RBAC server-side even when UI gating exists.

## ANTI-PATTERNS

- Do not place core business logic directly in `route.ts` files.
- Do not trust client-provided tenant identifiers for privileged writes.
- Do not bypass `withAuth` on admin/system endpoints.
- Do not use deprecated global SAML metadata endpoint when tenant route is available.
- Do not return unstructured ad-hoc JSON shapes when shared response patterns exist.
