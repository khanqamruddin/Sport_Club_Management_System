# Deployment Guide — Apex Athletics (Sport Club Management System)

## 1. Project Overview
**Apex Athletics (`Sport_Club_Management_System`)** is a responsive, production-ready frontend web application for athletic club operations. It includes a public club landing page (sports disciplines, coach specialists, live membership plans, tournaments, and house rules), an administration login portal, a 404 Not Found page, and a 14-table interactive administration dashboard with weekly timetables, one-screen session roll call, printable official fee receipts, Member 360° profiles, CSV export, and a SQL schema explorer.

The frontend is **backend-independent**:
- **Mode A (Seed Data Enabled)**: Runs completely standalone on Vercel or locally using isolated seed data (`src/seed/clubSeedData.js`) and `localStorage` persistence (`src/services/mockClubService.js`).
- **Mode B (Seed Data Disabled)**: Connects to your own deployed backend API (`VITE_API_BASE_URL`) through a centralized HTTP client (`src/services/apiClient.js`).

---

## 2. Technology Stack & Detected Versions
| Layer | Technology / Package | Version |
|---|---|---|
| Runtime | Node.js | `v24.19.0` (Node >= 20 LTS supported) |
| Package Manager | npm | `11.17.0` |
| Build Tool & Dev Server | Vite (`vite`) | `^6.2.0` (resolved `6.4.6`) |
| Bundler Engine | Rollup WASM (`@rollup/wasm-node` override) | `^4.70.2` |
| Language | HTML5, CSS3, ES2022 Modules (Vanilla JS) | Native |
| Testing | Node Built-in Test Runner (`node --test`) | Native |
| Optional Local API Server | Node.js `http` (`server.js`) | Native (no Express required) |

---

## 3. System Requirements
- **Node.js**: v20.x LTS or newer (verified on v24.19.0)
- **npm**: v10.x or newer
- **Git**: Any modern version (`git --version`)
- **Accounts** (for deployment):
  - Free [GitHub](https://github.com) account
  - Free [Vercel](https://vercel.com) account

---

## 4. Project Folder Structure
```text
Sport_Club_Management_System/
├── index.html                  # Root Vite HTML entry (Landing, Login, Dashboard, 404, Modals)
├── package.json                # Scripts, Vite devDependency, Rollup WASM override
├── vite.config.js              # Vite production build configuration (outputs to dist/)
├── vercel.json                 # Vercel SPA rewrites, security headers & cache headers
├── .env.example                # Safe public environment variable template
├── .env                        # Local environment file (gitignored, never commit)
├── .gitignore                  # Excludes node_modules/, dist/, .env*, logs
├── deployment.md               # This deployment & maintenance guide
├── server.js                   # Optional local dev API server (port 8000)
├── data/
│   └── club-data.json          # Local JSON store used only by optional server.js
├── public/
│   ├── robots.txt
│   └── images/                 # Static club logo and sport photographs
├── scripts/
│   └── check-project.mjs       # Syntax, asset & architecture verification script
├── src/
│   ├── main.js                 # App entry point, router, error boundary & UI handlers
│   ├── styles/
│   │   └── main.css            # Complete responsive theme, animations & print receipt CSS
│   ├── config/
│   │   ├── env.js              # Typed environment variable reader
│   │   └── api.js              # Centralized base URL & endpoint registry
│   ├── seed/
│   │   └── clubSeedData.js     # 14-table schema metadata & initial seed records
│   ├── services/
│   │   ├── apiClient.js        # Fetch wrapper (timeouts, auth header, JSON/FormData, CORS)
│   │   ├── authService.js      # Login/logout & expiring session management
│   │   ├── clubService.js      # Facade switching cleanly between Seed Mode & Backend API
│   │   └── mockClubService.js  # Isolated Mode A seed CRUD & club business rules
│   └── utils/
│       ├── dom.js              # XSS escaping, sport images, CSV builder
│       └── validators.js       # Shared constraint, overlap, capacity & payment sync rules
└── tests/
    └── app.test.mjs            # Automated unit & service tests
```

---

## 5. Installation Instructions
1. Clone or open the project directory:
   ```bash
   cd Sport_Club_Management_System
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create your local `.env` file from `.env.example` (if not present):
   - **PowerShell (Windows):**
     ```powershell
     Copy-Item .env.example .env
     ```
   - **macOS / Linux:**
     ```bash
     cp .env.example .env
     ```

---

## 6. Local Development Setup
Start the Vite development server:
```bash
npm run dev
```
Open the local URL printed in the terminal (default `http://localhost:5173`).

To run automated checks and tests locally:
```bash
npm run lint
npm test
```

*(Optional)* To test **Mode B** locally against `server.js` on `http://localhost:8000/api`:
1. Set `VITE_ENABLE_SEED_DATA=false` and `VITE_API_BASE_URL=http://localhost:8000/api` in `.env`.
2. In terminal 1, start the optional local API:
   ```bash
   npm run server
   ```
3. In terminal 2, start Vite:
   ```bash
   npm run dev
   ```

---

## 7. Environment Variables Explanation
All browser-exposed variables in Vite **must** start with `VITE_`:

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8000/api` | Base URL of your backend REST API (no trailing slash). |
| `VITE_API_TIMEOUT_MS` | `10000` | Request timeout in milliseconds before aborting hung API calls. |
| `VITE_ENABLE_SEED_DATA` | `true` | `true` = Mode A (local seed demo); `false` = Mode B (live backend API). |

> **Security Rule:** Never store database passwords, JWT signing secrets, API private keys, or admin credentials in `VITE_*` environment variables, because Vite bundles `VITE_*` values into client-side browser JavaScript.

---

## 8. Seed Data Enable / Disable Instructions
### Enable Seed Data (Mode A — Standalone Demo / No Backend Required)
Set in `.env` (or Vercel Environment Variables):
```env
VITE_ENABLE_SEED_DATA=true
```
- Loads predefined sample data for all 14 club entities.
- All dashboards, charts, filters, roll calls, receipts, and CRUD forms work locally and persist in browser `localStorage`.
- The Dashboard displays a **`Seed Mode (Local Demo)`** badge and a **`Reset Demo Data`** button.

### Disable Seed Data (Mode B — Real Backend Mode)
Set in `.env` (or Vercel Environment Variables):
```env
VITE_ENABLE_SEED_DATA=false
VITE_API_BASE_URL=https://your-backend-domain.com/api
```
- **No sample/mock data is loaded.**
- All requests go directly to your backend API via `src/services/apiClient.js`.
- Empty backend responses render clean empty states, and unreachable backends show a clear retry banner instead of crashing.

---

## 9. API Backend Configuration
All endpoints are centralized in `src/config/api.js`. Your backend should implement:
- `GET /health` → `{ status: "ok" }`
- `GET /public-overview` → `{ club, sports, membershipPlans, coaches, facilities, tournaments }`
- `POST /login` → `{ token, user: { email, name, role, avatar } }`
- `POST /logout` → `{ ok: true }`
- `GET /dashboard` (Bearer token) → `{ schema, tables, metrics, sportBreakdown }`
- `POST /tables/:table` (Bearer token) → `{ record, syncedNote, dashboard }`
- `PATCH /tables/:table/:id` (Bearer token) → `{ record, syncedNote, dashboard }`
- `DELETE /tables/:table/:id` (Bearer token) → `{ deletedId, dashboard }`
- `POST /attendance/roll-call` (Bearer token) → `{ savedCount, dashboard }`

Enable CORS on your backend to allow your Vercel frontend origin (`https://your-app.vercel.app`) and `Authorization` + `Content-Type` headers.

---

## 10. Production Build Instructions
Build the optimized production bundle locally:
```bash
npm run build
```
Output is generated in `dist/`. Preview the exact production build locally before deploying:
```bash
npm run preview
```
Open `http://localhost:4173`.

---

## 11. Vercel Account Setup
1. Visit [https://vercel.com/signup](https://vercel.com/signup).
2. Click **Continue with GitHub** (recommended so Vercel can access your repositories automatically).
3. Authorize Vercel for your GitHub account.

---

## 12. GitHub Repository Setup
1. Go to [https://github.com/new](https://github.com/new).
2. Enter a repository name, e.g. `sport-club-management-system`.
3. Keep **Add a README file** unchecked (we already have project files).
4. Click **Create repository** and copy the repository HTTPS URL (`https://github.com/<username>/sport-club-management-system.git`).

---

## 13. Pushing the Project to GitHub
Run these commands inside `Sport_Club_Management_System`:
```bash
git init
git branch -M main
git add .
git status   # Verify .env and node_modules/ are NOT listed!
git commit -m "Prepare Sport Club Management System for Vercel deployment"
git remote add origin https://github.com/<username>/sport-club-management-system.git
git push -u origin main
```

---

## 14. Connecting GitHub with Vercel
1. Log in to [Vercel Dashboard](https://vercel.com/dashboard).
2. Click **Add New... → Project**.
3. Under **Import Git Repository**, find `sport-club-management-system` and click **Import**.
4. Grant repository access if prompted.

---

## 15. Configuring Vercel Project Settings
Vercel reads `vercel.json` automatically, and you should verify these settings in the Import screen:
- **Framework Preset**: `Vite`
- **Root Directory**: `./`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Install Command**: `npm install`

---

## 16. Configuring Production Environment Variables
In the Vercel Import screen (or later under **Project Settings → Environment Variables**), add:
- **For standalone demo on Vercel (no backend yet):**
  - `VITE_ENABLE_SEED_DATA` = `true`
  - `VITE_API_BASE_URL` = `http://localhost:8000/api`
  - `VITE_API_TIMEOUT_MS` = `10000`
- **When your real backend is deployed:**
  - `VITE_ENABLE_SEED_DATA` = `false`
  - `VITE_API_BASE_URL` = `https://api.yourdomain.com/api`
  - `VITE_API_TIMEOUT_MS` = `10000`

Select **Production**, **Preview**, and **Development** checkboxes, then click **Save**.

---

## 17. Deploying the Project
1. Click **Deploy** in Vercel.
2. Wait ~20–45 seconds for `npm install` and `npm run build` to finish.
3. Once complete, click **Visit** to open your live `https://<project>.vercel.app` URL.

---

## 18. Testing the Deployed Application
After deployment, verify:
1. Open `https://<your-app>.vercel.app/` — verify Landing Page, images, sports gallery, coaches, and animated Apex Athletics logo.
2. Click **Login** → test invalid login (shows error banner), then log in (`admin@sportclub.com` / `admin7979` in Seed Mode).
3. Test `/dashboard` — switch across sidebar bands, open a Member 360° profile, toggle Weekly Timetable, open Session Roll Call, and open a Payment Receipt.
4. Refresh the browser directly on `/dashboard` — verify `vercel.json` rewrite keeps the page working instead of showing a Vercel 404.
5. Visit `https://<your-app>.vercel.app/does-not-exist` — verify your custom **404 Page Not Found** appears with working **Return to Homepage** and **Go Back** buttons.
6. Test on mobile viewport (browser DevTools ~390px) — verify zero horizontal scroll and working mobile Menu button.

---

## 19. Custom Domain Configuration
1. Open your Vercel project → **Settings → Domains**.
2. Type your domain (e.g. `apexathletics.com`) and click **Add**.
3. Follow Vercel's DNS instructions at your domain registrar:
   - Apex domain (`@`): `A` record → `76.76.21.21`
   - `www` subdomain: `CNAME` record → `cname.vercel-dns.com`
4. Vercel automatically provisions an HTTPS SSL certificate once DNS propagates.

---

## 20. Troubleshooting Common Deployment Errors
| Issue | Cause | Fix |
|---|---|---|
| Refreshing `/dashboard` gives 404 | Missing SPA fallback rewrite | Verify `vercel.json` is in the repository root with `"rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]`. |
| Images return 404 | Wrong path or missing `public/images/` | Keep images in `public/images/` and reference them as `/images/<filename>.jpg`. |
| Build fails with Rollup native error on Windows | Windows Smart App Control blocking `.node` binary | Keep `"overrides": { "rollup": "npm:@rollup/wasm-node@^4.70.2" }` in `package.json` and regenerate `package-lock.json`. |
| API requests fail in Mode B (`NETWORK_OR_CORS`) | Backend offline or missing CORS headers | Ensure `VITE_API_BASE_URL` uses `https://` in production and backend sends `Access-Control-Allow-Origin` for your Vercel domain. |
| Changes to `.env` in Vercel didn't apply | Vite injects `VITE_*` at build time | Trigger a **Redeploy** in Vercel after changing Environment Variables. |

---

## 21. How to Update the Project After Deployment
Make your code edits locally, test them, and push to GitHub:
```bash
npm run lint
npm test
npm run build
git add .
git commit -m "Update frontend functionality"
git push origin main
```

---

## 22. How to Redeploy New Changes
- **Automatic**: Pushing to the `main` branch automatically triggers a new Vercel **Production** deployment.
- **Preview Branches**: Pushing to any feature branch (e.g. `git checkout -b feature/new-report && git push origin feature/new-report`) automatically creates an isolated Vercel **Preview URL** for testing before merging into `main`.
- **Manual Redeploy**: In Vercel Dashboard → **Deployments** → click `...` → **Redeploy** (useful after updating Environment Variables).

---

## 23. How to Configure a Future Backend
1. Deploy your backend API (Node.js/Express, FastAPI, NestJS, etc.) to Railway, Render, Fly.io, AWS, or VPS with HTTPS.
2. Ensure endpoints match `src/config/api.js` (or update `API_ENDPOINTS` in `src/config/api.js` in one place).
3. In Vercel **Settings → Environment Variables**:
   - Set `VITE_API_BASE_URL` = `https://your-backend-api.com/api`
   - Set `VITE_ENABLE_SEED_DATA` = `false`
4. Trigger a Redeploy in Vercel. Zero UI component files need to be modified.

---

## 24. Rollback Instructions
1. Open your project in **Vercel Dashboard → Deployments**.
2. Locate the last known healthy production deployment.
3. Click the **`...`** menu on that deployment → **Promote to Production** (or **Instant Rollback**).
4. Traffic switches back immediately without needing a rebuild.

---

## 25. Production Maintenance Checklist
- [ ] Keep `.env` excluded from Git (`.gitignore` verified).
- [ ] Run `npm audit` periodically to check for dependency advisories.
- [ ] Run `npm run lint`, `npm test`, and `npm run build` before every push to `main`.
- [ ] Verify HTTPS and CORS rules whenever backend domains change.
- [ ] Test `/`, `/login`, `/dashboard`, and `/404` after each major release.
- [ ] Back up your real backend database before schema migrations (when using Mode B).
