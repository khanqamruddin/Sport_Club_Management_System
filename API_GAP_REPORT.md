# API Gap & Architecture Audit Report (`API_GAP_REPORT.md`)

**Audited Artifacts**:
- Frontend API Config & Client: `src/config/api.js`, `src/config/env.js`, `src/services/apiClient.js`, `src/services/authService.js`, `src/services/clubService.js`
- Frontend UI & Validation: `index.html`, `src/main.js`, `src/seed/clubSeedData.js`, `src/utils/validators.js`
- Existing Node.js Prototype API: `server.js`
- Source-of-Truth Schema: 14 MySQL DDL tables supplied

---

## 1. Existing vs. Proposed API Summary

| Metric | Observed Count | Notes |
|---|---|---|
| Frontend routes analyzed | **4** | `/`, `/login`, `/dashboard`, `/*` (404 fallback), plus **2** dashboard sub-tabs and **6** modal workflows |
| Database tables analyzed | **14** | Full 14-table SQL schema |
| Frontend features requiring backend communication | **24** | Auth (`login`/`logout`/session check), Public overview, Dashboard overview, `14 × CRUD`, Member 360, Receipt, Timetable, Roll Call roster + bulk save, CSV export |
| Existing routes in `server.js` / `src/config/api.js` | **8** implemented / **10** configured | `/api/health`, `/api/public-overview`, `/api/login`, `/api/logout`, `/api/dashboard`, `/api/attendance/roll-call`, `POST /api/tables/:tableName`, `PATCH/DELETE /api/tables/:tableName/:id`; `/api/assets/upload` is configured in `api.js` but **404** in `server.js` |
| Proposed DRF `/api/v1/` endpoints | **96** | `4` Auth + `2` Public/Health + `1` Overview + `84` Entity CRUD (`14 × 6`) + `5` Relationship/Workflow endpoints |
| **DRF CRUD Coverage (Existing Prototype)** | **0% (`/api/v1/`)** · **50% (generic `/tables/*`)** | Legacy prototype only supports `POST`, `PATCH`, `DELETE` via generic `/api/tables/{tableName}`; **0/14 `GET` list**, **0/14 `GET {id}`**, and **0/14 `PUT`** per-resource endpoints exist |

---

## 2. Missing Endpoints & Incomplete CRUD Operations

1. **Zero Dedicated Resource Endpoints (`/api/v1/<resource>/`)**:
   - Currently `server.js` routes all 14 tables through dynamic `/api/tables/:tableName`.
   - **`GET /api/tables/:tableName` and `GET /api/tables/:tableName/:id` return `404`**: Individual resource listing and single-record retrieval do not exist at all in HTTP mode.
   - **`PUT` is missing across all 14 tables**: `apiClient.put` exists in `apiClient.js`, but neither `clubService.js` nor `server.js` implements `PUT`.
2. **Monolithic Dashboard Payload (`GET /api/dashboard`)**:
   - Downloads **every row of all 14 tables**, full `TABLE_SCHEMA`, KPI `metrics`, and `sportBreakdown` in a single unpaginated response on login AND re-sends the entire database dump inside every `POST`/`PATCH`/`DELETE`/`roll-call` response.
   - **Impact**: Will cause severe payload bloat, slow load times, and concurrency/memory issues as club records grow.
   - **Correction**: Split into `GET /api/v1/dashboard/overview/` (aggregates + top previews) + paginated `GET /api/v1/<resource>/` endpoints.
3. **Missing Authentication Session Endpoints**:
   - `POST /api/v1/auth/token/refresh/` (Refresh JWT token — current frontend relies on a static client `12h` `expiresAt` timestamp in `localStorage`/`sessionStorage`).
   - `GET /api/v1/auth/me/` (Verify session & hydrate admin profile cleanly without loading `/dashboard`).
4. **Missing Server-Side Pagination, Search, Filtering, and Sorting**:
   - All search (`#table-search`), status/discipline pill filters (`#table-filter-strips`), and timetable sorting currently run in browser JS memory across full tables.
   - DRF endpoints must support `?page=`, `?page_size=`, `?search=`, `?ordering=`, FK filters (`?sport_id=`, `?member_id=`, `?session_id=`), and enum filters (`?status=`, `?payment_status=`, `?gender=`, `?category=`, `?equipment_condition=`).
5. **Missing Relationship & Modal Endpoints (Currently Synthesized in Client JS)**:
   - **Member 360 Profile (`#member-profile-modal`)** joins `Member` + 5 child tables in browser memory → needs `GET /api/v1/members/{id}/profile/`.
   - **Fee Receipt (`#receipt-modal`)** joins `Payment` + `Member` in memory → needs `GET /api/v1/payments/{id}/receipt/`.
   - **Weekly Timetable (`#session-timetable-wrap`)** groups/sorts sessions + calculates capacity in memory → needs `GET /api/v1/training-sessions/timetable/`.
   - **Roll Call Roster (`#rollcall-modal`)** joins `Session_Enrollment` + `Member` + `Attendance` in memory → needs `GET /api/v1/training-sessions/{id}/roster/`.
   - **CSV Export (`#export-csv-btn`)** currently exports only client-loaded rows → add `?export=csv` query support on all 14 list endpoints so filtered full-dataset exports work with server pagination.

---

## 3. Frontend Features Without Schema or Backend Coverage

| Feature / File Reference | Current Behavior | Gap Details | Recommendation |
|---|---|---|---|
| **Trial Booking Modal** (`#trial-modal`, `#trial-form` in `index.html` & `src/main.js#L2343-L2379`) | Generates random `TRIAL-XXXX` pass confirmation purely in browser memory | **No corresponding SQL table** (`Trial_Booking` / `Lead`) exists in the 14 supplied tables, and no API endpoint is called. | Either keep as informational inquiry UI (forwarding via email/WhatsApp) or explicitly approve adding a 15th table (`Trial_Booking`) before creating `POST /api/v1/public/trial-requests/`. **Not added to DRF spec** per strict schema rule. |
| **Asset Upload Endpoint** (`API_ENDPOINTS.UPLOAD_ASSET = "/assets/upload"` in `src/config/api.js` & `clubService.uploadAsset()`) | Defined in `api.js` / `clubService.js`; unit-tested with `FormData` | **Returns `404` in `server.js`**, has **no UI upload button/form** in `index.html`, and **no image/media column** exists in the 14 SQL tables (`Sport`, `Coach`, `Member`). | Remove unused endpoint from `api.js` or add image column (`image_url` / media storage) in schema if admin photo uploads are planned later. |
| **Unused Health Check** (`API_ENDPOINTS.HEALTH = "/health"`) | Implemented in `server.js` and defined in `api.js` | Never invoked by any frontend service or view. | Retain `/api/v1/health/` for deployment monitoring / uptime checks. |

---

## 4. Schema Constraints, Relationship & Business-Rule Gaps

1. **Admin Authentication Not Modeled in SQL `Staff` Table**:
   - The supplied `Staff` SQL table only stores `(staff_id, name, gender, phone, email, role, salary)` — no `password_hash`, `is_active`, or permission fields. `server.js` hardcodes `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars (`admin@sportclub.com` / `admin7979`).
   - **DRF Requirement**: Use Django's built-in `User` (`AUTH_USER_MODEL`, `is_staff=True`) linked via `email` to `Staff` (without mutating the supplied 14-table columns).
2. **`Coach.age` Minimum Age Mismatch**:
   - `clubSeedData.js` sets `min: 18` for `Coach.age`, while the SQL `Coach` table defines `age INT NOT NULL` without a `CHECK (age >= 18)` constraint. DRF Serializer should enforce `min_value=18` (or confirm desired minimum) to match frontend UI validation.
3. **Heuristic Payment Settlement (`Payment` → Child Tables)**:
   - `Payment` in SQL has `FK (member_id) REFERENCES Member(member_id)` only—it lacks explicit FK references to `Member_Membership.record_id`, `Session_Enrollment.enrollment_id`, or `Tournament_Registration.registration_id`.
   - `validators.js` (`syncLinkedPayment()`) matches a `Paid` payment against the first `Pending` record with the exact same `member_id` and `amount`.
   - **Risk**: Ambiguous if a member has two pending items with identical amounts (e.g., two `₹2,000` dues).
   - **Recommendation**: In Django, execute this heuristic inside `@transaction.atomic` during `POST/PATCH /api/v1/payments/` and document clearly (or consider adding optional target metadata in a future schema revision).
4. **Concurrency Risk on `Equipment` Stepper (`+/-`)**:
   - Clicking `+` or `-` sends `PATCH /api/tables/Equipment/{id}` with an absolute `quantity` computed in the browser. Two simultaneous admins could overwrite each other's stock change. DRF should support atomic updates (`F('quantity') + delta`) or validate `quantity >= 0` with optimistic checks.
5. **Application-Layer Business Rules Required in DRF Serializers (`validators.js`)**:
   - Since MySQL does not enforce cross-table time/capacity checks natively in the supplied DDL, DRF serializers must enforce:
     - `Facility`: `closing_time > opening_time`
     - `Member_Membership`: `expiry_date >= joining_date`
     - `Tournament`: `end_date >= start_date`
     - `Training_Session`: `[session_time, session_time + duration)` inside `Facility.opening_time..closing_time`, plus zero time overlap on `session_date` for both `facility_id` and `coach_id`
     - `Session_Enrollment`: prevent duplicate `(member_id, session_id)` with `status='Enrolled'`, and enforce `enrolled_count < Facility.capacity`
     - **Referential Delete Guard (`ON DELETE RESTRICT`)**: Return `409 Conflict` when deleting `Member`, `Sport`, `Coach`, `Membership`, `Facility`, `Training_Session`, or `Tournament` with existing child rows.

---

## 5. Existing Endpoint Inconsistencies (`src/config/api.js`) & Recommended Corrections

| Issue | Current Definition (`src/config/api.js`) | Recommended DRF Alignment (`VITE_API_BASE_URL` = `http://localhost:8000/api/v1`) |
|---|---|---|
| No API versioning prefix | Base URL `.../api`, endpoints `/login`, `/dashboard` | Standardize under `/api/v1/` across all endpoints |
| Singular/inconsistent action naming | `/login`, `/logout`, `/public-overview` | Resource-grouped paths: `/auth/login/`, `/auth/logout/`, `/auth/token/refresh/`, `/auth/me/`, `/public/overview/`, `/dashboard/overview/` |
| Trailing slashes missing | `/login`, `/tables/${name}` | Follow DRF `APPEND_SLASH=True` convention with trailing `/` on all routes |
| Generic `/tables/:tableName` bypasses REST | `RECORDS(tableName)`, `RECORD(tableName, id)` | Map `TABLE_SCHEMA` keys to explicit REST endpoints (`/members/`, `/member-memberships/`, `/training-sessions/`, etc.) |
| `401` Payload Key Mismatch in `apiClient.js` | `apiClient.js` reads `payload.error || payload.message` | DRF returns `payload.detail` for `401`/`403`/`404` and field dictionaries for `400`; update `apiClient.js` during backend integration to read `payload.detail \|\| payload.error` |
| Unimplemented upload helper | `UPLOAD_ASSET: "/assets/upload"` | Remove or defer until media schema requirements are approved |
