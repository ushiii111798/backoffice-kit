# COMPONENTS LAYER KNOWLEDGE BASE

## OVERVIEW

`src/components` is the UI composition layer. Keep it presentation-focused; data/auth/business flows live in hooks/lib.

## STRUCTURE

```text
src/components/
|- ui/                     # Reusable primitive components
|- admin/                  # Admin-facing composed widgets/views
|- monitoring/, payments/, qless/   # Feature-specific display modules
`- dashboard-*.tsx         # App shell navigation/header components
```

## WHERE TO LOOK

| Task                   | Location                                                                      | Notes                                    |
| ---------------------- | ----------------------------------------------------------------------------- | ---------------------------------------- |
| Shared primitives      | `src/components/ui/*`                                                         | Generic, reusable controls               |
| Navigation shell       | `src/components/dashboard-sidebar.tsx`, `src/components/dashboard-header.tsx` | Locale/admin navigation composition      |
| Session/account UI     | `src/components/sessions-list.tsx`                                            | Session management views                 |
| Feature charts/widgets | `src/components/d3-*.tsx`, feature subdirs                                    | Visualization and page-level composition |

## CONVENTIONS

- Keep components focused on rendering and interaction states.
- Pull data through hooks (`src/hooks/**`) instead of direct fetch calls inside views.
- Keep user-facing strings translation-ready; avoid hardcoded copy.
- Reuse `ui` primitives rather than reimplementing base controls.

## ANTI-PATTERNS

- Do not place tenant/rbac business rules in presentation components.
- Do not access Prisma/server-only modules from this layer.
- Do not duplicate API request logic already provided by hooks/api-client.
- Do not fork primitive styles when a `ui` variant/prop can cover the use case.
