#!/usr/bin/env bash
# Production build (Render runs this on every deploy).
set -o errexit -o nounset -o pipefail
cd "$(dirname "$0")"

echo "==> Building the frontend"
(cd frontend && npm ci --include=dev --no-fund --no-audit && npm run build)
rm -rf backend/frontend_build
cp -r frontend/dist backend/frontend_build

echo "==> Installing the backend"
cd backend
pip install -r requirements.txt
python manage.py collectstatic --noinput --clear

echo "==> Updating the database"
python manage.py migrate --noinput
# Render's free plan has no shell, so demo data is created here. Safe to repeat.
if [ "${SEED_DEMO:-0}" = "1" ]; then
  python manage.py seed_demo
fi
