#!/bin/sh
set -e

# Apply database migrations and gather static files before starting the server.
python manage.py migrate --noinput
python manage.py collectstatic --noinput

exec "$@"
