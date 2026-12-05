#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "Starting VyralClipper Backend (http://127.0.0.1:8000)..."
(
  cd "$ROOT_DIR/backend"
  PYTHONPATH="$ROOT_DIR/backend" "$ROOT_DIR/backend/.venv/bin/uvicorn" app.main:app --host 127.0.0.1 --port 8000
) &
BACK_PID=$!

echo "Starting VyralClipper Frontend (http://localhost:5173)..."
(
  cd "$ROOT_DIR/frontend"
  npm run dev -- --host 127.0.0.1 --port 5173
) &
FRONT_PID=$!

trap 'kill "$BACK_PID" "$FRONT_PID" 2>/dev/null || true' EXIT INT TERM
wait
