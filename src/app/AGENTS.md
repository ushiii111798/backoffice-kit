# APP LAYER KNOWLEDGE BASE

## OVERVIEW

`src/app` is the App Router orchestration layer: layouts/pages, locale routing, and API route hosting.

## STRUCTURE

```text
src/app/
|- [locale]/                 # Locale-prefixed pages/layouts
|  |- (dashboard)/           # Authenticated dashboard shell
|  `- admin/                 # Admin UI pages
|- api/                      # Route handlers (thin orchestration)
|- layout.tsx                # Root HTML shell
|- page.tsx                  # Redirects `/` -> default locale
`- providers.tsx             # App-level client providers
```

## WHERE TO LOOK

| Task                   | Location                                  | Notes                           |
| ---------------------- | ----------------------------------------- | ------------------------------- |
| Root redirect behavior | `src/app/page.tsx`                        | Locale-first redirect           |
| Locale layout/messages | `src/app/[locale]/layout.tsx`             | next-intl integration           |
| Dashboard shell        | `src/app/[locale]/(dashboard)/layout.tsx` | Shared private frame            |
| Admin page composition | `src/app/[locale]/admin/**/page.tsx`      | Page wiring and i18n text keys  |
| API route topology     | `src/app/api/**/route.ts`                 | Delegate writes to `src/lib/**` |

## CONVENTIONS

- Keep page/layout files orchestration-only; domain logic stays in `src/lib/**`.
- Prefer hooks/components for data and rendering details; keep route segment files small.
- All user-facing text goes through translations (`next-intl` + `lang/*.json`).
- Respect locale-first URL model (`/[locale]/...`) and middleware routing expectations.

## ANTI-PATTERNS

- Do not instantiate Prisma/domain services directly in page files.
- Do not hardcode copy in page components.
- Do not duplicate permission logic in pages when server route already enforces it.
- Do not place cross-route shared business logic in this layer; move to `src/lib/**`.
