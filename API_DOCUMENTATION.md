# Django REST Framework API Documentation (`API_DOCUMENTATION.md`)

**Base URL**: `http://localhost:8000/api` (development) / `https://api.your-domain.com/api` (production)  
**Authentication Header**: `Authorization: Bearer <access_token>`  
**Cookie Auth (Refresh/Logout)**: `HttpOnly` cookie `scms_refresh_token` + header `X-CSRFToken` (with `credentials: "include"`)

---

## 1. Authentication & User Endpoints

| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/google/` | `AllowAny` (10/min throttle) | Verifies `{ id_token }` with Google, creates/authenticates user by `sub`, returns `{ access, user, is_new_user }` & sets `HttpOnly` refresh cookie |
| `POST` | `/api/auth/login/` (alias `/api/login`) | `AllowAny` (10/min throttle) | Admin password login (`{ email, password }`), returns `{ access, user }` & sets `HttpOnly` refresh cookie |
| `POST` | `/api/auth/token/refresh/` | `AllowAny` + CSRF + refresh cookie/body (30/min throttle) | Rotates refresh token, blacklists previous refresh token, returns `{ access }` |
| `POST` | `/api/auth/token/verify/` | `AllowAny` | Validates `{ token }` or `Authorization: Bearer` (`200 { valid: true }` or `401`) |
| `POST` | `/api/auth/logout/` (alias `/api/logout`) | `IsAuthenticated` | Blacklists refresh token & clears `scms_refresh_token` cookie |
| `GET` | `/api/auth/me/` | `IsAuthenticated` | Returns current authenticated user profile, role, `member_id`, `profile_complete` |
| `GET` / `POST` | `/api/auth/me/profile/` | `IsAuthenticated` | Allows non-admin Google users to inspect or initialize their own `Member` row once |

---

## 2. Health & Public Endpoints

| Method | Endpoint | Auth / Permission | Purpose |
|---|---|---|---|
| `GET` | `/api/health/` | `AllowAny` | Application liveness (`200 { "status": "ok", "app": "Apex Athletics" }`) |
| `GET` | `/api/health/database/` | `IsAdminUser` | Runs `SELECT 1` database connectivity probe (`200 { status: "ok", connected: true, backend }` or `503`) |
| `GET` | `/api/public-overview` | `AllowAny` | Public club profile, sports, active memberships, sanitized coaches, facilities, training schedule, tournaments, stats |

---

## 3. Admin Dashboard & Table CRUD Endpoints

*All endpoints below require `IsAdminUser` (`401`/`403` for anonymous or non-admin users).*

| Method | Endpoint | Purpose & Notes |
|---|---|---|
| `GET` | `/api/dashboard` | Returns full admin dashboard payload (`schema`, `tables`, `metrics`, `sportBreakdown`) |
| `GET` / `POST` | `/api/tables/<tableName>/` | Lists or creates a record in any of the 14 SQL tables (`Member`, `Staff`, `Sport`, `Coach`, `Membership`, `Member_Membership`, `Payment`, `Facility`, `Equipment`, `Training_Session`, `Session_Enrollment`, `Attendance`, `Tournament`, `Tournament_Registration`); Payment `Paid` auto-settles matching pending obligations |
| `GET` / `PATCH` / `DELETE` | `/api/tables/<tableName>/<id>/` | Retrieves, updates, or deletes record by PK (`DELETE` returns `409 Conflict` if referenced by child FKs) |
| `POST` | `/api/attendance/roll-call` | Bulk attendance upsert `{ session_id, attendance_date, entries: [{ member_id, status, check_in_time?, remarks? }] }` |

---

## 4. User-Scoped / Anti-IDOR `/api/v1/` ViewSets

*Protected by `IsAdminOrOwnerMember` / `IsAdminOrReadOnlyOwnMember`: Admins access all records; regular Google members see **only** records matching their own `member_id` (`404` on other users' IDs, `403` on unauthorized writes).*

| Endpoint Base | Actions & Details |
|---|---|
| `/api/v1/members/` & `/api/v1/members/{id}/` | List / retrieve / update own `Member` profile + `GET /api/v1/members/{id}/profile/` (360 history) |
| `/api/v1/member-memberships/` | Member subscriptions (Admin CRUD, Member read-own) |
| `/api/v1/payments/` & `/api/v1/payments/{id}/receipt/` | Payment history & receipt JSON (Admin CRUD, Member read-own) |
| `/api/v1/session-enrollments/` | Session enrollments (Admin CRUD, Member read-own) |
| `/api/v1/attendance/` | Attendance history (Admin CRUD, Member read-own) |
| `/api/v1/tournament-registrations/` | Tournament registrations (Admin CRUD, Member read-own) |

---

## 5. Error Responses

- `400 Bad Request`: Validation error (`{ field: ["message"] }` or `{ non_field_errors: [...] }`)
- `401 Unauthorized`: Invalid/expired/missing JWT or unverified/invalid Google token
- `403 Forbidden`: Insufficient privileges (e.g., Member accessing admin dashboard or forging records)
- `404 Not Found`: Unknown resource or IDOR-filtered record outside user scope
- `409 Conflict`: Email collision on Google OAuth or `PROTECT` FK deletion block
- `429 Too Many Requests`: Exceeded auth rate limit (`10/min` on login/Google, `30/min` on refresh)
- `503 Service Unavailable`: Database offline or `GOOGLE_CLIENT_ID` unconfigured
