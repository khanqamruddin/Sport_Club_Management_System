# Google Authentication Setup Guide (`AUTH.md`)

**Project**: Apex Athletics — Sport Club Management System  
**Authentication Flow Used**: Google Identity Services (GIS) Client-Side Sign-In (`https://accounts.google.com/gsi/client`) → Backend Google ID Token Verification (`POST /api/auth/google/`) → Application JWT Access Token (in memory) + `HttpOnly` Refresh Token Cookie.

> Because this project uses the **Google Identity Services (GIS) ID Token callback** on the frontend and verifies the signed JWT `id_token` directly in Django via `google.oauth2.id_token.verify_oauth2_token`, **no backend OAuth callback/redirect URI is used**, and **`GOOGLE_CLIENT_SECRET` is not required** for this flow.

---

## A. Google Cloud Console Setup

Follow these steps to create your OAuth Client ID:

1. Open the Google Cloud Console: <https://console.cloud.google.com/>
2. Sign in with the Google account you want to manage this application under.
3. Click the project selector dropdown at the top-left and click **New Project** (e.g., `Apex-Athletics-SCMS`), or select an existing project.
4. In the left navigation menu, go to **APIs & Services** → **OAuth consent screen** (also labeled **Google Auth Platform** → **Branding / Overview** in newer Google Cloud Console UI).
   - Official documentation: <https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid>
5. Configure the **OAuth consent screen / Branding**:
   - Choose **External** (unless using a private Google Workspace organization).
   - App name: `Apex Athletics` (or `Sport Club Management System`).
   - User support email & developer contact email: enter your email address.
   - Click **Save and Continue**.
6. Configure **Audience / Test Users**:
   - While your app is in **Testing** publishing status, only Google accounts explicitly listed under **Audience → Test users** can sign in.
   - Add your test/admin Gmail accounts under **Test users**, then save. (When ready for public users, publish the app under **Audience → Publish App**.)
7. Navigate to **Clients** (**APIs & Services** → **Credentials** → **+ Create Credentials** → **OAuth client ID**, or **Google Auth Platform** → **Clients** → **+ Create client**).
8. Under **Application type**, select **Web application**.
9. Give the client a name (e.g., `Apex Athletics Web Client`).
10. Under **Authorized JavaScript origins**, add every frontend origin that loads the Login page:
    - Local Vite dev: `http://localhost:5173`
    - Local Vite `127.0.0.1`: `http://127.0.0.1:5173`
    - Local Vite preview: `http://localhost:4173`
    - Production frontend (later): `https://your-domain.com`
11. **Authorized redirect URIs**: Leave empty for the GIS JavaScript ID token flow implemented in this app (unless you add a redirect-based OAuth flow separately).
12. Click **Create** and copy the generated **Client ID** (ends in `.apps.googleusercontent.com`).

---

## B. Credentials Required

| Credential | Purpose | Where to Obtain | Mandatory? |
|---|---|---|---|
| `VITE_GOOGLE_CLIENT_ID` | Renders Google Sign-In button in frontend (`src/config/env.js`) | Google Cloud → Clients → Web Client ID | **Mandatory** (for Google Login) |
| `GOOGLE_CLIENT_ID` | Validates `aud` claim in backend `verify_oauth2_token` | Same Web Client ID as above | **Mandatory** (for Google Login) |
| `GOOGLE_CLIENT_SECRET` | Server-side auth-code exchange (unused in GIS ID-token flow) | Google Cloud → Clients → Client Secret | **Optional** (leave `CHANGE_ME_IF_REQUIRED_BY_FLOW`) |
| `DJANGO_SECRET_KEY` | Signs Django sessions, CSRF tokens & JWT fallback checks | Generate securely locally via Python `get_random_secret_key()` | **Mandatory** (`DJANGO_DEBUG=False`) |
| `DB_NAME` | Target MySQL database schema name | Your local MySQL server or cloud provider | **Mandatory** |
| `DB_USER` | MySQL account username | Your MySQL provider / DBA | **Mandatory** |
| `DB_PASSWORD` | MySQL account password | Your MySQL provider / DBA | **Mandatory** |
| `DB_HOST` | MySQL server hostname (`localhost` or remote endpoint) | Your MySQL provider | **Mandatory** |
| `DB_PORT` | MySQL TCP port (typically `3306`) | Your MySQL provider | **Mandatory** |

---

## C. Google OAuth Configuration (Origins vs. Redirect URIs)

- **Authorized JavaScript origins**: Exact protocol + domain + port (`scheme://host[:port]`) where the browser renders the Google button—for example:
  - Development frontend: `http://localhost:5173`
  - Production frontend: `https://your-domain.com`
  - *Do not include trailing slashes (`/`) or paths (`/login`) in JavaScript origins.*
- **Authorized redirect URIs**: Used only for server-redirect authorization code flows (`response_type=code`). Our implemented `src/main.js` uses GIS `google.accounts.id.initialize({ callback })`, which delivers the ID token directly to JS over `postMessage` and posts `{ id_token }` to your Django backend (`/api/auth/google/`).
- **Development backend example**: `http://localhost:8000` (must match `VITE_API_BASE_URL=http://localhost:8000/api` and appear in `CORS_ALLOWED_ORIGINS`).
- **Production backend example**: `https://api.your-domain.com` (must use `https://`, set `JWT_COOKIE_SECURE=True`, and configure `CORS_ALLOWED_ORIGINS` + `CSRF_TRUSTED_ORIGINS` to your production frontend origin).
- **Resolving `origin_mismatch` / `redirect_uri_mismatch`**:
  - Verify the exact URL bar in your browser (`http://localhost:5173` vs `http://127.0.0.1:5173` are treated as **two separate origins** by Google!).
  - Wait ~5 minutes after saving changes in Google Cloud Console before retrying.

---

## D. Configure the `.env` File

1. Locate `.env` in the root directory of `Sport_Club_Management_System/` (alongside `.env.example` and `package.json`).
2. Copy placeholder structure from `.env.example` if starting fresh, and replace `CHANGE_ME` values:
   ```dotenv
   VITE_API_BASE_URL=http://localhost:8000/api
   VITE_API_TIMEOUT_MS=10000
   VITE_ENABLE_SEED_DATA=false
   VITE_GOOGLE_CLIENT_ID=<your-client-id>.apps.googleusercontent.com

   DJANGO_SECRET_KEY=<generated-50-plus-char-random-secret>
   DJANGO_DEBUG=True
   DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1

   DB_ENGINE=django.db.backends.mysql
   DB_NAME=<your-mysql-db-name>
   DB_USER=<your-mysql-user>
   DB_PASSWORD=<your-mysql-password>
   DB_HOST=localhost
   DB_PORT=3306

   GOOGLE_CLIENT_ID=<your-client-id>.apps.googleusercontent.com
   ADMIN_EMAIL=admin@sportclub.com

   JWT_ACCESS_TOKEN_LIFETIME_MINUTES=15
   JWT_REFRESH_TOKEN_LIFETIME_DAYS=7
   CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173
   CSRF_TRUSTED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173
   FRONTEND_URL=http://localhost:5173
   ```
3. **Formatting rules**:
   - Do **not** wrap values in quotes unless the value contains `#` or spaces; avoid spaces around `=`.
   - Keep `.env` out of GitHub (`.gitignore` already excludes `.env` and `.env*.local`).
   - Use separate Google Client IDs / DB credentials for development vs. production.
   - Restart **both** Django (`python backend/manage.py runserver`) and Vite (`npm run dev`) after editing `.env`.

---

## E. Google Login Activation Checklist

- [ ] Google Cloud project created.
- [ ] Google Auth Platform / Consent screen configured.
- [ ] Test users added (while app status is `Testing`).
- [ ] Web Application OAuth Client ID generated.
- [ ] Authorized JavaScript origins added (`http://localhost:5173`, etc.).
- [ ] `VITE_GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_ID` added to `.env`.
- [ ] `VITE_ENABLE_SEED_DATA=false` set in `.env` (for real backend mode).
- [ ] MySQL credentials configured in `.env` and migrations applied.
- [ ] Django database connectivity verified (`/api/health/database/`).
- [ ] Google Login tested on `http://localhost:5173/login`.
- [ ] Application JWT refresh (`/api/auth/token/refresh/`) and logout (`/api/auth/logout/`) verified.
- [ ] Production domain added to Authorized JavaScript origins before deploying.

---

## F. Troubleshooting

- **Error 400: `origin_mismatch` / `redirect_uri_mismatch`**: Ensure the exact scheme, host, and port in the browser (`localhost` vs `127.0.0.1`, port `5173` vs `4173`) is listed under **Authorized JavaScript origins** with no trailing slash.
- **Error 403: `access_denied`**: Your Google App is in `Testing` mode and the signing-in email is missing from **Audience → Test users**, or the user cancelled consent.
- **Invalid Google Client ID / `"Google OAuth client ID is not configured"` (`503`)**: `VITE_GOOGLE_CLIENT_ID` (frontend) and `GOOGLE_CLIENT_ID` (backend) must both be set to the identical Client ID and both servers restarted.
- **Invalid or expired Google ID token (`401`)**: Verify your machine clock is synced (NTP) and ensure the frontend requests a fresh credential on click rather than replaying a stale token.
- **Conflict (`409`)**: An unlinked local account or another Google `sub` already uses that email; prevents silent account takeover.
- **CORS / CSRF errors (`403` on refresh)**: Confirm your frontend URL appears in both `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS`, and requests use `credentials: "include"`.
- **Django MySQL connection error (`OperationalError`)**: Ensure the MySQL service is running, user has privileges on `DB_NAME`, and `DB_HOST`/`DB_PORT`/`DB_PASSWORD` are accurate.

---

## G. Credentials I Need to Configure Manually

1. `VITE_GOOGLE_CLIENT_ID` — **Mandatory** (Google Cloud Console → Credentials → Web OAuth Client ID)
2. `GOOGLE_CLIENT_ID` — **Mandatory** (Same Web OAuth Client ID from Google Cloud Console)
3. `DJANGO_SECRET_KEY` — **Mandatory for production** (Generate locally with: `.venv\Scripts\python.exe -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"`)
4. `DB_NAME` — **Mandatory** (MySQL database name created on your MySQL server)
5. `DB_USER` — **Mandatory** (MySQL username)
6. `DB_PASSWORD` — **Mandatory** (MySQL user password)
7. `DB_HOST` — **Mandatory** (`localhost` for local MySQL, or host from cloud DB provider)
8. `DB_PORT` — **Mandatory** (`3306` default MySQL port)
9. `GOOGLE_CLIENT_SECRET` — **Optional** (Not needed for the GIS ID Token flow implemented here)
