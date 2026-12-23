#!/usr/bin/env bash
# First-time bootstrap & redeploy script for Ubuntu EC2 (/var/www/apex-athletics)
set -euo pipefail

APP_DIR="/var/www/apex-athletics"
cd "$APP_DIR"

if [ ! -f "$APP_DIR/.env" ]; then
  echo "ERROR: $APP_DIR/.env not found. Copy deploy/aws/.env.aws.example to .env and fill credentials first."
  exit 1
fi

echo "==> Installing Python dependencies into .venv..."
if [ ! -d "$APP_DIR/.venv" ]; then
  python3 -m venv "$APP_DIR/.venv"
fi
"$APP_DIR/.venv/bin/pip" install --upgrade pip
"$APP_DIR/.venv/bin/pip" install -r "$APP_DIR/requirements.txt"

echo "==> Installing frontend dependencies & building dist/..."
npm ci
npm run build

echo "==> Running Django system checks, migrations & collectstatic..."
"$APP_DIR/.venv/bin/python" "$APP_DIR/backend/manage.py" check
"$APP_DIR/.venv/bin/python" "$APP_DIR/backend/manage.py" migrate --noinput
"$APP_DIR/.venv/bin/python" "$APP_DIR/backend/manage.py" collectstatic --noinput

echo "==> Setting permissions and restarting services..."
sudo chown -R www-data:www-data "$APP_DIR/backend/staticfiles" "$APP_DIR/dist"
sudo systemctl restart apex-gunicorn
sudo nginx -t
sudo systemctl reload nginx

echo "==> Deployment complete! Verify: curl -i http://127.0.0.1/api/health/"
