# Production Deployment Guide (`DEPLOYMENT.md`)

## 1. Architecture Overview
- **Frontend**: Static Vite SPA built to `dist/` (deployable on Vercel via `vercel.json`).
- **Backend**: Django + DRF API in `backend/` connected to MySQL (`DB_ENGINE=django.db.backends.mysql`).

## 2. Backend Deployment Checklist
1. Host `backend/` on a WSGI/ASGI Python host (Railway, Render, AWS EC2/ECS, DigitalOcean, etc.) using `gunicorn scms_backend.wsgi:application --chdir backend`.
2. Install dependencies from root `requirements.txt` (`pip install -r requirements.txt`).
3. Configure production environment variables on your host:
   - `DJANGO_SECRET_KEY=<strong-50+-char-secret>`
   - `DJANGO_DEBUG=False`
   - `DJANGO_ALLOWED_HOSTS=api.your-domain.com`
   - `DB_ENGINE=django.db.backends.mysql`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`
   - `GOOGLE_CLIENT_ID=<your-client-id>.apps.googleusercontent.com`
   - `ADMIN_EMAIL=admin@sportclub.com`
   - `JWT_COOKIE_SECURE=True`
   - `JWT_COOKIE_SAMESITE=None` *(required if frontend and backend run on different domains over HTTPS; use `Lax` if under the same root domain/subdomain setup)*
   - `CORS_ALLOWED_ORIGINS=https://your-domain.com`
   - `CSRF_TRUSTED_ORIGINS=https://your-domain.com`
   - `FRONTEND_URL=https://your-domain.com`
4. Run `python backend/manage.py migrate` and `python backend/manage.py createsuperuser` (if needed for Django Admin).

## 3. Frontend Production Integration (Vercel)
In your Vercel project settings → Environment Variables:
- `VITE_API_BASE_URL=https://api.your-domain.com/api`
- `VITE_ENABLE_SEED_DATA=false`
- `VITE_GOOGLE_CLIENT_ID=<your-client-id>.apps.googleusercontent.com`

## 4. Google OAuth & HTTPS Requirements
- In Google Cloud Console → **Authorized JavaScript origins**, add `https://your-domain.com` (and remove `localhost` on production-only OAuth clients).
- Serve both frontend and backend over **HTTPS** so `HttpOnly; Secure` refresh cookies and `X-CSRFToken` work properly in modern browsers.
