# UI PRIMITIVES KNOWLEDGE BASE

## OVERVIEW

`src/components/ui` hosts reusable design primitives used across dashboard/admin pages.

## STRUCTURE

```text
src/components/ui/
|- form controls      # input, textarea, select, checkbox-like controls
|- feedback overlays  # dialog, toast, alert, tooltip patterns
`- data/chrome blocks # table, chart, sidebar, breadcrumb primitives
```

## WHERE TO LOOK

| Task                  | Location                                                                                        | Notes                             |
| --------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------- |
| Base form controls    | `src/components/ui/input.tsx`, `src/components/ui/textarea.tsx`, `src/components/ui/select.tsx` | Keep API stable for callers       |
| Overlay/feedback      | `src/components/ui/dialog.tsx`, `src/components/ui/toast.tsx`, `src/components/ui/alert.tsx`    | Shared UX patterns                |
| Navigation/chrome     | `src/components/ui/sidebar.tsx`, `src/components/ui/breadcrumb.tsx`                             | Shell-level primitives            |
| Data display controls | `src/components/ui/table.tsx`, `src/components/ui/chart.tsx`                                    | Generic rendering building blocks |

## CONVENTIONS

- Treat primitives as generic building blocks, not feature-specific components.
- Prefer prop-driven variants over duplicating near-identical files.
- Preserve accessibility attributes and keyboard interactions when extending.
- Keep styling token/utility based; avoid business-domain assumptions.

## ANTI-PATTERNS

- Do not embed tenant/admin business logic in primitive components.
- Do not hardcode feature copy in reusable controls.
- Do not break existing prop contracts without coordinated refactors.
- Do not reach into server-only modules (`src/lib/**`) from this directory.
