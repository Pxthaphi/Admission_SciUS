#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export NEXT_PUBLIC_BASE_PATH=/scius-admission
export APP_URL="https://scidi.tsu.ac.th$NEXT_PUBLIC_BASE_PATH"

export SUPABASE_PUBLIC_URL=https://scidi.tsu.ac.th:8443

if [ "${1:-}" = init ]; then
  if [ ! -f .env ]; then
    sh scripts/generate-env.sh
  fi
  exit 0
fi

exec docker compose -f docker-compose.yml -f compose.scidi.yml "$@"
