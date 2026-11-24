#!/bin/bash
set -e

# Enable PostGIS on default database (resqnet)
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    CREATE EXTENSION IF NOT EXISTS postgis;
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
EOSQL

# Create and enable PostGIS on test database (resqnet_test)
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    SELECT 'CREATE DATABASE resqnet_test'
    WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'resqnet_test')\gexec
EOSQL

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "resqnet_test" <<-EOSQL
    CREATE EXTENSION IF NOT EXISTS postgis;
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
EOSQL

echo "ResQNet databases initialized with PostGIS successfully."
