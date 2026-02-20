# LIB LAYER KNOWLEDGE BASE

## OVERVIEW

`src/lib` is the shared domain and infrastructure layer (auth, db, scheduler, notifications, middleware, reporting).

## STRUCTURE

```text
src/lib/
|- auth.ts, totp.ts, saml.ts     # Authentication and identity protocols
|- database.ts, middleware.ts    # Prisma access and request auth helpers
|- api-response.ts               # Standard API response/error wrappers
|- scheduler/                    # Distributed scheduler + queue orchestration
|- notifications/                # Slack/Telegram/email adapters
|- reports/                      # Report templates and generator
|- logger*.ts                    # Logging contracts/config/implementation
`- startup.ts                    # Application boot/shutdown lifecycle
```

## WHERE TO LOOK

| Task                    | Location                                     | Notes                                   |
| ----------------------- | -------------------------------------------- | --------------------------------------- |
| Credential/session auth | `src/lib/auth.ts`                            | Token issue/verify + session revocation |
| Request authorization   | `src/lib/middleware.ts`                      | `withAuth` and RBAC gate wiring         |
| DB client/tenancy data  | `src/lib/database.ts`                        | Prisma singleton and query entry        |
| Scheduler internals     | `src/lib/scheduler/distributed-scheduler.ts` | Job lifecycle and control path          |
| Notification channels   | `src/lib/notifications/*.ts`                 | Channel-specific delivery adapters      |
| Boot lifecycle          | `src/lib/startup.ts`                         | Startup/shutdown orchestration          |

## CONVENTIONS

- Keep framework-agnostic business logic here; call from route handlers/hooks.
- Keep module interfaces explicit; avoid implicit return shapes for shared services.
- Use central logger utilities rather than ad-hoc console output.
- Preserve tenant isolation assumptions in service-level queries.
- Keep external integration code (mail, SAML, messaging, scheduler) behind focused modules.

## ANTI-PATTERNS

- Do not import `src/app/**` route modules into `src/lib/**`.
- Do not leak unvalidated client payloads into privileged service operations.
- Do not duplicate auth/session logic outside `auth.ts` + middleware helpers.
- Do not bypass shared API response/error conventions from this layer's callers.
- Do not introduce `any`-based escape hatches in shared service contracts.
