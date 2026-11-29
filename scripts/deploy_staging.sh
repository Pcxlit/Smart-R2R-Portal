#!/usr/bin/env bash
# Deploys the app on the staging machine with one command:
#   ./scripts/deploy_staging.sh          build, start, add demo data if the DB is empty
#   ./scripts/deploy_staging.sh --reset  same, but wipe the database first
set -euo pipefail
cd "$(dirname "$0")/.."

echo "Building and starting containers..."
docker compose up -d --build

echo "Waiting for the backend..."
for i in $(seq 1 30); do
  if curl -sf http://localhost:8001/health > /dev/null; then break; fi
  sleep 2
done

docker compose exec -T backend python -m app.seed "$@"

echo "Done. Website: http://localhost:8080   API docs: http://localhost:8001/docs"
