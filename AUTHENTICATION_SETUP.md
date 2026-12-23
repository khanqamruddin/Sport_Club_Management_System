# Authentication Architecture & Setup (`AUTHENTICATION_SETUP.md`)

## 1. Implemented Authentication Pipeline

1. **Google Sign-In (`#login-view` → `POST /api/auth/google/`)**:
   - Frontend loads Google Identity Services (`https://accounts.google.com/gsi/client`) using `VITE_GOOGLE_CLIENT_ID`.
   - Upon sign-in, Google calls `handleGoogleCredentialResponse(response)` with a signed JWT `id_token`.
   - `authService.loginWithGoogle(idToken)` sends `{ id_token }` via `POST /api/auth/google/` (`credentials: "include"`).
   - Backend (`club/services.py` → `verify_google_id_token`) validates signature against Google certs (`google.oauth2.id_token.verify_oauth2_token`), `iss` (`accounts.google.com` / `https://accounts.google.com`), `aud == GOOGLE_CLIENT_ID`, `exp`, `iat`, and `email_verified == True`.
   - Backend matches users primarily by stable **`sub`** inside `club_google_account` (`GoogleSocialAccount.google_sub`), refusing unverified emails (`401`) and refusing to auto-merge existing unlinked email accounts (`409 Conflict`).
2. **JWT & HttpOnly Refresh Cookie Lifecycle**:
   - Backend issues a short-lived **access JWT** (`JWT_ACCESS_TOKEN_LIFETIME_MINUTES`, default 15 min) in the JSON response body (`{ access, user }`) and sets the **refresh JWT** inside an `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookie (`scms_refresh_token` scoped to `/api/auth/`).
   - Frontend stores the **access token exclusively in JavaScript memory** (never in `localStorage`) and automatically refreshes expired access tokens on `401` via single-flight `POST /api/auth/token/refresh/` (`X-CSRFToken` protected).
   - Refresh token rotation (`ROTATE_REFRESH_TOKENS=True`) and blacklisting (`BLACKLIST_AFTER_ROTATION=True`) revoke old refresh tokens on refresh and on `POST /api/auth/logout/`.

## 2. Google Cloud Console Setup

See [AUTH.md](file:///C:/Users/Qamruddin/.gemini/antigravity/scratch/Sport_Club_Management_System/AUTH.md) for the step-by-step Google Cloud Console walkthrough.

## 3. Localhost vs. Production Configuration

- **Local Development**:
  - Backend: `DJANGO_DEBUG=True`, `JWT_COOKIE_SECURE=False`, `VITE_API_BASE_URL=http://localhost:8000/api`, `VITE_ENABLE_SEED_DATA=false`
  - Allowed Origins: `http://localhost:5173`, `http://127.0.0.1:5173` in Google Cloud Console, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS`.
  - Run Django: `.\.venv\Scripts\python.exe backend\manage.py runserver 8000`
  - Run Vite: `npm run dev`
- **Production**:
  - `DJANGO_DEBUG=False`, `DJANGO_SECRET_KEY=<strong-random-key>`, `JWT_COOKIE_SECURE=True`, HTTPS enabled across both frontend (`FRONTEND_URL`) and Django API (`VITE_API_BASE_URL`).
