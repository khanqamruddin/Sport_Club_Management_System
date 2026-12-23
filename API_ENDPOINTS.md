# API Endpoints Specification (`API_ENDPOINTS.md`)

**Target Framework**: Django REST Framework (DRF)  
**API Base Prefix**: `/api/v1/`  
**Content Negotiation**: `application/json` (plus `?export=csv` on all 14 resource list endpoints to preserve existing `Export CSV` toolbar action)  
**Authentication Scheme**: Bearer JWT (`rest_framework_simplejwt`) or DRF Token Authentication; default permission class `IsAdminUser` except public health, public landing overview, login, and token refresh.  
**Implementation Status**: All **96** `/api/v1/` endpoints below are **PROPOSED** for future Django development; the existing codebase only has legacy unversioned routes in `server.js` (`/api/*`).

---

## Global DRF Conventions

- **Standard Paginated List Envelope (`200 OK`)**:
  ```json
  {
    "count": 25,
    "next": "/api/v1/<resource>/?page=2",
    "previous": null,
    "summary": { "total": 25, "primary_stat": 18, "secondary_stat": 7 },
    "results": []
  }
  ```
- **Bypass Pagination for Dropdowns**: Append `?all=true` (or `?page_size=200`) when `#record-modal` loads FK dropdown options.
- **Standard Error Responses**:
  - `400 Bad Request`: `{ "<field>": ["Validation error"], "non_field_errors": ["..."] }`
  - `401 Unauthorized`: `{ "detail": "Authentication credentials were not provided." }`
  - `403 Forbidden`: `{ "detail": "You do not have permission to perform this action." }`
  - `404 Not Found`: `{ "detail": "Not found." }`
  - `409 Conflict`: `{ "detail": "Cannot delete record: referenced by child records.", "referencing_table": "<Table>" }`

---

## Module 1: Authentication & Session (`4` Endpoints)

### 1.1 `POST /api/v1/auth/login/` *(Replaces existing `POST /api/login`)*
1. **Endpoint URL**: `/api/v1/auth/login/`
2. **HTTP Method**: `POST`
3. **Purpose**: Authenticate club administrator and issue JWT access/refresh tokens plus profile info.
4. **Related DB Tables**: Django Auth User (`Staff` identity mapping via `email`)
5. **Required Request Fields**: `email` (string), `password` (string)
6. **Optional Request Fields**: `remember` (boolean)
7. **Query Parameters**: None
8. **Expected JSON Response**:
   ```json
   {
     "access": "<jwt-access-token>",
     "refresh": "<jwt-refresh-token>",
     "user": { "email": "admin@sportclub.com", "name": "Qamruddin Khan", "role": "Administration", "avatar": "QK" }
   }
   ```
9. **Expected Status Codes**: `200 OK`, `400 Bad Request`, `401 Unauthorized`
10. **Auth & Permissions**: Public (`AllowAny`); rejects non-admin users (`403`).

### 1.2 `POST /api/v1/auth/logout/` *(Replaces existing `POST /api/logout`)*
1. **Endpoint URL**: `/api/v1/auth/logout/`
2. **HTTP Method**: `POST`
3. **Purpose**: Blacklist refresh token / invalidate active admin session.
4. **Related DB Tables**: JWT Outstanding/Blacklisted Token tables
5. **Required Request Fields**: `refresh` (string, optional if cookie-based or client token discard)
6. **Optional Request Fields**: None
7. **Query Parameters**: None
8. **Expected JSON Response**: `{ "detail": "Signed out successfully." }`
9. **Expected Status Codes**: `200 OK`, `205 Reset Content`, `400 Bad Request`, `401 Unauthorized`
10. **Auth & Permissions**: Authenticated Admin (`IsAdminUser`).

### 1.3 `POST /api/v1/auth/token/refresh/` *(Missing / Proposed)*
1. **Endpoint URL**: `/api/v1/auth/token/refresh/`
2. **HTTP Method**: `POST`
3. **Purpose**: Exchange a valid refresh token for a fresh short-lived access token.
4. **Related DB Tables**: JWT Token tables
5. **Required Request Fields**: `refresh` (string)
6. **Optional Request Fields**: None
7. **Query Parameters**: None
8. **Expected JSON Response**: `{ "access": "<new-jwt-access-token>" }`
9. **Expected Status Codes**: `200 OK`, `401 Unauthorized`
10. **Auth & Permissions**: Public with valid refresh token (`AllowAny`).

### 1.4 `GET /api/v1/auth/me/` *(Missing / Proposed)*
1. **Endpoint URL**: `/api/v1/auth/me/`
2. **HTTP Method**: `GET`
3. **Purpose**: Validate bearer token on `/dashboard` reload and return active administrator metadata.
4. **Related DB Tables**: Django Auth User (`Staff` lookup by `email`)
5. **Required Request Fields**: None
6. **Optional Request Fields**: None
7. **Query Parameters**: None
8. **Expected JSON Response**: `{ "email": "admin@sportclub.com", "name": "Qamruddin Khan", "role": "Administration", "avatar": "QK", "is_staff": true }`
9. **Expected Status Codes**: `200 OK`, `401 Unauthorized`
10. **Auth & Permissions**: `IsAdminUser`.

---

## Module 2: System Health & Public Landing (`2` Endpoints)

### 2.1 `GET /api/v1/health/` *(Replaces `GET /api/health`)*
1. **Endpoint URL**: `/api/v1/health/`
2. **HTTP Method**: `GET`
3. **Purpose**: Liveness/readiness check confirming API and MySQL database availability.
4. **Related DB Tables**: None (DB ping)
5. **Required / Optional Request Fields**: None
6. **Query Parameters**: None
7. **Expected JSON Response**: `{ "status": "ok", "app": "Apex Athletics", "database": "connected" }`
8. **Expected Status Codes**: `200 OK`, `503 Service Unavailable`
9. **Auth & Permissions**: `AllowAny`.

### 2.2 `GET /api/v1/public/overview/` *(Replaces `GET /api/public-overview`)*
1. **Endpoint URL**: `/api/v1/public/overview/`
2. **HTTP Method**: `GET`
3. **Purpose**: Populate public landing page sections (club profile, sports catalog, active plans, sanitized coach directory, facility cards, training batches, upcoming tournaments, and telemetry counters). Never exposes member PII (`Member` emails/phones/addresses) or `Staff`/`Payment` financial rows.
4. **Related DB Tables**: `Sport`, `Membership` (`status='Active'`), `Coach`, `Facility`, `Training_Session`, `Tournament`, `Member` (aggregate count only)
5. **Required / Optional Request Fields**: None
6. **Query Parameters**: `?sport=<sport_id_or_name>` (optional filter for `training_sessions`)
7. **Expected JSON Response**:
   ```json
   {
     "club": { "name": "Khan Athletic & Sports Club", "brand_name": "Apex Athletics", "address": "...", "hours": "...", "phone": "...", "email": "..." },
     "sports": [],
     "membership_plans": [],
     "coaches": [{ "coach_id": 1, "name": "Kabir Mehta", "experience": 11, "sport_name": "Tennis" }],
     "facilities": [],
     "training_sessions": [],
     "tournaments": [],
     "stats": { "total_members": 5, "total_sports": 5, "total_coaches": 4, "total_sessions": 4, "total_tournaments": 3, "total_facilities": 4 }
   }
   ```
8. **Expected Status Codes**: `200 OK`
9. **Auth & Permissions**: `AllowAny` (`GET` read-only).

---

## Module 3: Dashboard Overview Analytics (`1` Endpoint)

### 3.1 `GET /api/v1/dashboard/overview/` *(Replaces monolithic `GET /api/dashboard`)*
1. **Endpoint URL**: `/api/v1/dashboard/overview/`
2. **HTTP Method**: `GET`
3. **Purpose**: Return aggregated KPI metrics, per-sport breakdown chart data, top 4 recent sessions/payments/tournaments, sports preview cards, and sidebar row counts—eliminating full-database dumps over the wire.
4. **Related DB Tables**: Read-only aggregates across all 14 tables (`Member`, `Staff`, `Sport`, `Coach`, `Membership`, `Member_Membership`, `Payment`, `Facility`, `Equipment`, `Training_Session`, `Session_Enrollment`, `Attendance`, `Tournament`, `Tournament_Registration`).
5. **Required / Optional Request Fields**: None
6. **Query Parameters**: `?limit=4` (optional item count for overview feed lists)
7. **Expected JSON Response**:
   ```json
   {
     "metrics": {
       "total_members": 5, "active_subscriptions": 3, "total_staff_and_coaches": 7,
       "total_coaches": 4, "total_facilities": 4, "total_sessions": 4,
       "total_tournaments": 3, "total_equipment_units": 67, "paid_revenue": 25900.00,
       "pending_payments": 1, "present_attendance": 2, "total_attendance": 3
     },
     "sport_breakdown": [{ "sport_id": 1, "sport_name": "Tennis", "coaches": 1, "sessions": 1, "facilities": 1 }],
     "table_counts": { "Member": 5, "Staff": 3, "...": 0 },
     "sports_preview": [],
     "upcoming_sessions": [],
     "recent_payments": [],
     "active_tournaments": []
   }
   ```
8. **Expected Status Codes**: `200 OK`, `401 Unauthorized`, `403 Forbidden`
9. **Auth & Permissions**: `IsAdminUser`.

---

## Modules 4–17: Core Entity CRUD Endpoints (`14 Entities × 6 Methods = 84 Endpoints`)

Every database table exposes a full DRF `ModelViewSet` at `/api/v1/<resource>/` and `/api/v1/<resource>/{id}/` supporting:
1. `GET /api/v1/<resource>/` — List records (`200 OK`, paginated + `?search=`, `?ordering=`, `?export=csv`, `?all=true`)
2. `GET /api/v1/<resource>/{id}/` — Retrieve single record (`200 OK` / `404 Not Found`)
3. `POST /api/v1/<resource>/` — Create record (`201 Created` / `400 Bad Request`)
4. `PUT /api/v1/<resource>/{id}/` — Full update (`200 OK` / `400` / `404`)
5. `PATCH /api/v1/<resource>/{id}/` — Partial update (`200 OK` / `400` / `404`)
6. `DELETE /api/v1/<resource>/{id}/` — Delete record (`204 No Content` / `404` / `409 Conflict` when child FK exists)

*All 84 entity endpoints require `IsAdminUser` authentication (`401`/`403` when unauthenticated or non-admin).*

| # | DB Table & URL Resource | Methods | Required Request Fields (`POST`/`PUT`) | Optional Request Fields | Supported Query Params | Response Object Schema |
|---|---|---|---|---|---|---|
| 4 | **`Member`** (`/api/v1/members/`, `/api/v1/members/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `name` (str ≤50), `age` (int >0), `gender`, `phone` (str ≤15, unique), `address` (str ≤100) | `email` (email ≤50, unique, nullable) | `search`, `gender`, `page`, `page_size`, `ordering`, `export=csv`, `all=true` | `{ member_id, name, age, gender, phone, email, address }` |
| 5 | **`Staff`** (`/api/v1/staff/`, `/api/v1/staff/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `name` (str ≤50), `gender`, `phone` (unique ≤15), `role` (str ≤30), `salary` (decimal ≥0) | `email` (email ≤50, unique, nullable) | `search`, `gender`, `role`, `page`, `page_size`, `ordering`, `export=csv`, `all=true` | `{ staff_id, name, gender, phone, email, role, salary }` |
| 6 | **`Sport`** (`/api/v1/sports/`, `/api/v1/sports/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `sport_name` (unique ≤50), `sport_type` (≤30), `fees` (decimal), `duration` (int), `category` (≤30) | `description` (str ≤100, nullable) | `search`, `category`, `sport_type`, `page`, `page_size`, `ordering`, `export=csv`, `all=true` | `{ sport_id, sport_name, sport_type, fees, duration, description, category }` |
| 7 | **`Coach`** (`/api/v1/coaches/`, `/api/v1/coaches/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `name` (≤50), `age` (int), `gender`, `phone` (unique ≤15), `sport_id` (FK→Sport), `experience` (int ≥0) | None | `search`, `sport_id`, `gender`, `page`, `page_size`, `ordering`, `export=csv`, `all=true` | `{ coach_id, name, age, gender, phone, sport_id, sport_name, experience }` |
| 8 | **`Membership`** (`/api/v1/memberships/`, `/api/v1/memberships/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `plan_name` (unique ≤30), `duration` (int), `fees` (decimal) | `start_date`, `end_date`, `status` (default `'Active'`) | `search`, `status`, `page`, `page_size`, `ordering`, `export=csv`, `all=true` | `{ membership_id, plan_name, duration, fees, start_date, end_date, status }` |
| 9 | **`Member_Membership`** (`/api/v1/member-memberships/`, `/api/v1/member-memberships/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `member_id` (FK), `membership_id` (FK), `joining_date`, `expiry_date` (`>=joining_date`), `amount` (decimal) | `status` (default `'Active'`) | `search`, `status`, `member_id`, `membership_id`, `page`, `page_size`, `ordering`, `export=csv` | `{ record_id, member_id, member_name, membership_id, plan_name, joining_date, expiry_date, amount, status }` |
| 10 | **`Payment`** (`/api/v1/payments/`, `/api/v1/payments/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `member_id` (FK), `amount` (decimal ≥0), `payment_date`, `payment_mode`, `receipt_no` (unique ≤30) | `payment_status` (default `'Pending'`) | `search`, `payment_status`, `payment_mode`, `member_id`, `page`, `page_size`, `ordering`, `export=csv` | `{ payment_id, member_id, member_name, amount, payment_date, payment_mode, payment_status, receipt_no, synced_note? }` |
| 11 | **`Facility`** (`/api/v1/facilities/`, `/api/v1/facilities/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `facility_name` (≤50), `location` (≤50), `capacity` (int >0), `sport_id` (FK), `opening_time`, `closing_time` (`>opening_time`) | None | `search`, `sport_id`, `page`, `page_size`, `ordering`, `export=csv`, `all=true` | `{ facility_id, facility_name, location, capacity, sport_id, sport_name, opening_time, closing_time }` |
| 12 | **`Equipment`** (`/api/v1/equipment/`, `/api/v1/equipment/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `equipment_name` (≤50), `sport_id` (FK), `quantity` (int ≥0), `price` (decimal) | `equipment_condition` (default `'Good'`), `purchase_date` | `search`, `sport_id`, `equipment_condition`, `page`, `page_size`, `ordering`, `export=csv` | `{ equipment_id, equipment_name, sport_id, sport_name, quantity, price, equipment_condition, purchase_date }` |
| 13 | **`Training_Session`** (`/api/v1/training-sessions/`, `/api/v1/training-sessions/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `sport_id` (FK), `coach_id` (FK), `facility_id` (FK), `session_date`, `session_time`, `duration` (int) | None | `search`, `sport_id`, `coach_id`, `facility_id`, `session_date`, `page`, `page_size`, `ordering`, `export=csv`, `all=true` | `{ session_id, sport_id, sport_name, coach_id, coach_name, facility_id, facility_name, facility_capacity, enrolled_count, session_date, session_time, duration }` |
| 14 | **`Session_Enrollment`** (`/api/v1/session-enrollments/`, `/api/v1/session-enrollments/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `member_id` (FK), `session_id` (FK), `enrollment_date`, `fee` (decimal) | `status` (default `'Enrolled'`), `payment_status` (default `'Pending'`) | `search`, `status`, `payment_status`, `session_id`, `member_id`, `page`, `page_size`, `ordering`, `export=csv` | `{ enrollment_id, member_id, member_name, session_id, enrollment_date, status, fee, payment_status }` |
| 15 | **`Attendance`** (`/api/v1/attendance/`, `/api/v1/attendance/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `member_id` (FK), `session_id` (FK), `attendance_date`, `status` | `check_in_time`, `remarks` (≤100) | `search`, `status`, `session_id`, `member_id`, `attendance_date`, `page`, `page_size`, `ordering`, `export=csv` | `{ attendance_id, member_id, member_name, session_id, attendance_date, status, check_in_time, remarks }` |
| 16 | **`Tournament`** (`/api/v1/tournaments/`, `/api/v1/tournaments/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `tournament_name` (≤50), `sport_id` (FK), `venue` (≤50), `start_date`, `end_date` (`>=start_date`), `entry_fee` (decimal) | None | `search`, `sport_id`, `page`, `page_size`, `ordering`, `export=csv`, `all=true` | `{ tournament_id, tournament_name, sport_id, sport_name, venue, start_date, end_date, entry_fee }` |
| 17 | **`Tournament_Registration`** (`/api/v1/tournament-registrations/`, `/api/v1/tournament-registrations/{id}/`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `member_id` (FK), `tournament_id` (FK), `registration_date` | `team_name` (≤50), `payment_status` (default `'Pending'`), `result` (≤30) | `search`, `payment_status`, `tournament_id`, `member_id`, `page`, `page_size`, `ordering`, `export=csv` | `{ registration_id, member_id, member_name, tournament_id, tournament_name, registration_date, team_name, payment_status, result }` |

---

## Module 18: Custom Operational & Relationship Endpoints (`5` Endpoints)

### 18.1 `GET /api/v1/members/{id}/profile/` *(Missing / Proposed — backs `#member-profile-modal`)*
1. **Endpoint URL**: `/api/v1/members/{id}/profile/`
2. **HTTP Method**: `GET`
3. **Purpose**: Return full Member 360 history and summary KPIs (`active_plans`, `total_paid`, `sessions_enrolled`, `attendance_present`).
4. **Related DB Tables**: `Member`, `Member_Membership`, `Membership`, `Payment`, `Session_Enrollment`, `Training_Session`, `Attendance`, `Tournament_Registration`, `Tournament`
5. **Required / Optional Request Fields**: None (Path `{id}` = `member_id`)
6. **Query Parameters**: None
7. **Expected JSON Response**: `{ "member": {...}, "summary": { "active_plans": 1, "total_paid": 18000, "sessions_enrolled": 1, "attendance_present": 1, "attendance_total": 1 }, "memberships": [], "payments": [], "enrollments": [], "attendance": [], "tournament_registrations": [] }`
8. **Expected Status Codes**: `200 OK`, `401 Unauthorized`, `404 Not Found`
9. **Auth & Permissions**: `IsAdminUser`.

### 18.2 `GET /api/v1/payments/{id}/receipt/` *(Missing / Proposed — backs `#receipt-modal`)*
1. **Endpoint URL**: `/api/v1/payments/{id}/receipt/`
2. **HTTP Method**: `GET`
3. **Purpose**: Return printable fee receipt payload joining payment record with member contact info.
4. **Related DB Tables**: `Payment`, `Member`
5. **Required / Optional Request Fields**: None (Path `{id}` = `payment_id`)
6. **Query Parameters**: None
7. **Expected JSON Response**: `{ "payment": { "payment_id": 1, "receipt_no": "...", "amount": "18000.00", "payment_date": "...", "payment_mode": "UPI", "payment_status": "Paid" }, "member": { "member_id": 1, "name": "...", "phone": "...", "email": "..." } }`
8. **Expected Status Codes**: `200 OK`, `401 Unauthorized`, `404 Not Found`
9. **Auth & Permissions**: `IsAdminUser`.

### 18.3 `GET /api/v1/training-sessions/timetable/` *(Missing / Proposed — backs `#session-timetable-wrap`)*
1. **Endpoint URL**: `/api/v1/training-sessions/timetable/`
2. **HTTP Method**: `GET`
3. **Purpose**: Return training sessions grouped by `session_date` sorted by `session_time`, with `sport_name`, `coach_name`, `facility_name`, and `enrolled_count / capacity`.
4. **Related DB Tables**: `Training_Session`, `Sport`, `Coach`, `Facility`, `Session_Enrollment`
5. **Required / Optional Request Fields**: None
6. **Query Parameters**: `?sport_id=&start_date=&end_date=&search=`
7. **Expected JSON Response**: `{ "days": [{ "date": "2026-12-14", "sessions": [...] }] }`
8. **Expected Status Codes**: `200 OK`, `401 Unauthorized`
9. **Auth & Permissions**: `IsAdminUser`.

### 18.4 `GET /api/v1/training-sessions/{id}/roster/` *(Missing / Proposed — backs `#rollcall-modal` load)*
1. **Endpoint URL**: `/api/v1/training-sessions/{id}/roster/`
2. **HTTP Method**: `GET`
3. **Purpose**: Return members currently `Enrolled` in `{id}` (`Training_Session`), merged with existing `Attendance` rows for the requested `attendance_date`.
4. **Related DB Tables**: `Training_Session`, `Session_Enrollment`, `Member`, `Attendance`
5. **Required / Optional Request Fields**: None (Path `{id}` = `session_id`)
6. **Query Parameters**: `?attendance_date=YYYY-MM-DD` (defaults to session's `session_date`)
7. **Expected JSON Response**: `{ "session_id": 1, "attendance_date": "2026-12-14", "roster": [{ "member_id": 1, "member_name": "Aarav Sharma", "phone": "9876543210", "status": "Present", "check_in_time": "06:30:00", "remarks": null }] }`
8. **Expected Status Codes**: `200 OK`, `401 Unauthorized`, `404 Not Found`
9. **Auth & Permissions**: `IsAdminUser`.

### 18.5 `POST /api/v1/attendance/roll-call/` *(Replaces `POST /api/attendance/roll-call`)*
1. **Endpoint URL**: `/api/v1/attendance/roll-call/`
2. **HTTP Method**: `POST`
3. **Purpose**: Atomically create or update attendance entries for multiple members in a single session/date roll call submission.
4. **Related DB Tables**: `Training_Session`, `Member`, `Attendance`
5. **Required Request Fields**: `session_id` (int FK), `attendance_date` (date), `entries` (non-empty array of `{ member_id, status }`)
6. **Optional Request Fields**: Inside each entry: `check_in_time` (time), `remarks` (str ≤100)
7. **Query Parameters**: None
8. **Expected JSON Response**: `{ "saved_count": 2, "records": [ { "attendance_id": 1, "member_id": 1, "session_id": 1, "attendance_date": "2026-12-14", "status": "Present", "check_in_time": "06:30:00", "remarks": null } ] }`
9. **Expected Status Codes**: `200 OK`, `400 Bad Request`, `401 Unauthorized`, `404 Not Found`
10. **Auth & Permissions**: `IsAdminUser`.
