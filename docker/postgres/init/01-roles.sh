#!/bin/sh
# Creates the two database roles required by constitution §11.7:
#   - towncrier_migrator: owns the schema and runs DDL (migrations only)
#   - towncrier_app:      DML only (SELECT/INSERT/UPDATE/DELETE), used by the running app and scripts
# Runs once, on first start of an empty data volume, as the bootstrap superuser.
set -eu

psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v migrator_password="$MIGRATOR_PASSWORD" \
  -v app_password="$APP_PASSWORD" \
  -v dbname="$POSTGRES_DB" <<'SQL'
CREATE ROLE towncrier_migrator LOGIN PASSWORD :'migrator_password';
CREATE ROLE towncrier_app LOGIN PASSWORD :'app_password';

GRANT CONNECT, CREATE ON DATABASE :"dbname" TO towncrier_migrator;
GRANT CONNECT ON DATABASE :"dbname" TO towncrier_app;

ALTER SCHEMA public OWNER TO towncrier_migrator;
GRANT USAGE ON SCHEMA public TO towncrier_app;

ALTER DEFAULT PRIVILEGES FOR ROLE towncrier_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO towncrier_app;
ALTER DEFAULT PRIVILEGES FOR ROLE towncrier_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO towncrier_app;
SQL
