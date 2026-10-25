#!/bin/sh
# Creates the API's database role. Postgres runs this once, on an empty data folder;
# the integration tests run the same file in their container, so both get the same role.
# Not superuser and not BYPASSRLS, or Row-Level Security would not apply to it (ADR-0008).
# Its table rights come from the migrations' grants.
set -eu

psql --set ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set appUser="$APP_DATABASE_USER" --set appPassword="$APP_DATABASE_PASSWORD" <<'SQL'
CREATE ROLE :"appUser" LOGIN PASSWORD :'appPassword'
  NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
SQL
