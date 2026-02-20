# Contributing

Thanks for taking the time to contribute.

## Quickstart

Prereqs: Node.js (LTS), pnpm, Docker (recommended for Postgres).

```bash
pnpm install
docker compose up -d
cp .env.example .env

pnpm db:generate
pnpm db:migrate
pnpm db:seed

pnpm dev
```

## Development workflow

- Keep changes small and focused.
- Prefer adding tests for behavior changes.
- Avoid committing real secrets. Keep `.env` local.

## Code style

- Follow `docs/code-style-guide.md`.
- Run format/lint checks before opening a PR.

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Database and Prisma

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

If you change the Prisma schema, include the migration and any necessary seed updates.

## Internationalization

If you add or change user-facing text, keep translations in sync.

```bash
pnpm translations:check
pnpm translations:sync
```

## Submitting changes

1. Fork the repo and create a branch.
2. Make your change.
3. Run checks:

   ```bash
   pnpm lint && pnpm typecheck && pnpm test
   ```

4. Open a Pull Request with:
   - what changed and why
   - how it was tested
   - any migration notes (if applicable)

## Reporting bugs

Open a GitHub Issue with steps to reproduce, expected vs actual behavior, and relevant logs.
