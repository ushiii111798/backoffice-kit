#!/bin/sh
set -e

echo "Starting OpsNow Platform..."

# Run database migrations if enabled
if [ "$SYS_CONFIG_DB_MIGRATION" = "true" ]; then
  echo "Running database migrations..."
  pnpm db:migrate:prod
  echo "Database migrations completed."
fi

# Run database seed if enabled
if [ "$SYS_CONFIG_DB_SEED" = "true" ]; then
  echo "Seeding database..."
  pnpm db:seed
  echo "Database seeding completed."
fi

echo "Starting application server..."
exec "$@"