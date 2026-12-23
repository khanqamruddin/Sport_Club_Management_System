# API Requirements Specification (`API_REQUIREMENTS.md`)

**Project**: Apex Athletics — Sport Club Management System (`sport-club-management-system` v2.0.0)  
**Target API Style**: Django REST Framework (DRF) `/api/v1/`  
**Scope**: Complete frontend-to-API traceability derived strictly from the existing frontend (`index.html`, `src/main.js`, `src/config/api.js`, `src/services/*`) and the supplied 14-table SQL schema.  
**Status Note**: Currently `0` DRF `/api/v1/` endpoints are implemented; the existing frontend (`VITE_ENABLE_SEED_DATA=true`) runs against `mockClubService.js` or the optional Node.js prototype (`server.js`) using legacy unversioned `/api/*` routes.

---

## 1. Frontend Pages, Views & Modals Analyzed

| # | Route / View ID | Page / Component | Auth Required | Purpose |
|---|---|---|---|---|
| 1 | `/` (`#landing-view`) | Public Landing Page | Public (`AllowAny`) | Club showcase, interactive venues, sports catalog, coaching specialists, training timetable preview, club telemetry counters, membership pricing, tournaments showcase, FAQ |
| 2 | `/login` (`#login-view`) | Administration Login | Public (`AllowAny`) | Admin-only credential authentication (`admin@sportclub.com`) |
| 3 | `/dashboard` (`#dashboard-view`) | Admin Overview & 14 Table Views | Admin JWT Bearer | KPIs, sport breakdown, quick add actions, dynamic CRUD across all 14 tables, search, filter strips, CSV export, weekly timetable, roll call, receipts, Member 360 |
| 4 | `/*` (`#notfound-view`) | 404 Not Found Page | Public | Static client-side fallback view (no API dependency) |
| 5 | `#record-modal` | Generic Add / Edit Form Modal | Admin JWT Bearer | Dynamically renders inputs and FK dropdowns from schema for all 14 tables |
| 6 | `#confirm-modal` | Delete Confirmation Modal | Admin JWT Bearer | Deletes single row and surfaces FK `PROTECT` (`409`) errors |
| 7 | `#receipt-modal` | Official Fee Receipt Modal | Admin JWT Bearer | Displays printable receipt combining `Payment` and `Member` details |
| 8 | `#rollcall-modal` | Training Session Roll Call Modal | Admin JWT Bearer | Loads session roster from `Session_Enrollment` + `Member` and saves bulk `Attendance` |
| 9 | `#member-profile-modal` | Member 360 Profile Modal | Admin JWT Bearer | Aggregates member's subscriptions, payments, enrollments, attendance, and tournaments |
| 10 | `#trial-modal` | Free Trial Walkthrough Modal | Public | Currently client-only confirmation (`TRIAL-XXXX`); **no backing SQL table** (see `API_GAP_REPORT.md`) |

---

## 2. Frontend Page → User Action → Database Table → Proposed DRF API Mapping

### 2.1 Public Landing Page (`/`) & Login (`/login`)

| Frontend Page & Component | User Action | Related DB Tables | Proposed DRF Endpoint | Method | Parameters | Request Body | Expected Response | Auth |
|---|---|---|---|---|---|---|---|---|
| Landing Page (`#landing-view` init) | Load public club info, sports, active plans, coaches, facilities, training schedule, tournaments, counters | `Sport`, `Membership`, `Coach`, `Facility`, `Training_Session`, `Tournament`, `Member` (count) | `/api/v1/public/overview/` | `GET` | Optional `?sport_name=<str>` (schedule filter) | None | `{ club, sports[], membership_plans[], coaches[], facilities[], training_sessions[], tournaments[], stats }` (`200`) | Public (`AllowAny`) |
| Schedule Filter (`#public-schedule-filters`) | Click sport pill (`All`, `Tennis`, `Swimming`, etc.) | `Training_Session`, `Sport`, `Coach`, `Facility` | `/api/v1/public/overview/?sport=<id>` | `GET` | Query `sport` | None | Filtered `training_sessions[]` or full overview (`200`) | Public |
| Login Page (`#login-form`) | Submit email & password (`Keep me signed in`) | Auth User (`Staff` / Admin) | `/api/v1/auth/login/` | `POST` | None | `{ email, password }` | `{ access, refresh, user: { email, name, role, avatar } }` (`200`) | Public |
| Session Boot (`getStoredSession` / future refresh) | Refresh expired access token seamlessly | Auth Token | `/api/v1/auth/token/refresh/` | `POST` | None | `{ refresh }` | `{ access }` (`200`) | Public (valid refresh token) |
| Dashboard Mount (`/dashboard`) | Verify active admin session identity | Auth User | `/api/v1/auth/me/` | `GET` | None | None | `{ email, name, role, avatar, is_admin }` (`200`) | `IsAdminUser` |
| Topbar Logout (`#dash-logout-btn`) | Click `Logout` button | Auth Token Blacklist | `/api/v1/auth/logout/` | `POST` | None | `{ refresh }` (optional) | `{ detail: "Logged out." }` (`200` / `205`) | `IsAdminUser` |

### 2.2 Dashboard Overview (`#tab-overview`)

| Frontend Component | User Action | Related DB Tables | Proposed DRF Endpoint | Method | Parameters | Request Body | Expected Response | Auth |
|---|---|---|---|---|---|---|---|---|
| Overview KPIs, Sport Strip, Activity Chart, Sessions/Payments/Tournaments Feeds | Load `/dashboard` overview | All 14 tables (read-only aggregates + top 4 recent items) | `/api/v1/dashboard/overview/` | `GET` | None | None | `{ metrics, sport_breakdown[], sports_preview[], upcoming_sessions[], recent_payments[], active_tournaments[], table_counts }` (`200`) | `IsAdminUser` |
| Retry Button (`#dash-retry-btn`) | Retry after network/API error | All aggregated metrics | `/api/v1/dashboard/overview/` | `GET` | None | None | Same as above (`200`) | `IsAdminUser` |

### 2.3 Dynamic CRUD Tables (`#tab-table`), Search, Filters, Dropdowns & Modals (All 14 Tables)

Every database table displayed in `#tab-table` supports:
- Opening from sidebar (`#dash-nav`), overview KPI (`data-jump-table`), or FK chip (`#id — label`)
- Instant text search (`#table-search`), status/category/gender/condition dropdown & pills (`#table-filter-select`, `#table-filter-strips`), discipline pills (`sport_id`)
- Add/Edit modal (`#record-form`) with FK selector options
- Delete modal (`#confirm-delete-btn`)

Below is the **per-entity action matrix** mapping all 14 database tables:

| DB Table | Component / Trigger | User Action | Proposed DRF Endpoint | Method | Params / Query | Request Body | Expected Response | Auth |
|---|---|---|---|---|---|---|---|---|
| `Member` | Sidebar `Members` / `#table-search` / Gender pill | List, search (`name`, `phone`, `email`, `address`), filter (`gender`), export CSV (`?export=csv`) | `/api/v1/members/` | `GET` | `?search=&gender=&page=&page_size=&ordering=&export=` | None | Paginated `{ count, next, previous, results: Member[] }` (`200`) | `IsAdminUser` |
| `Member` | `#record-modal` (`Edit`), FK dropdown | Fetch single member | `/api/v1/members/{id}/` | `GET` | Path `id` (`member_id`) | None | `Member` JSON (`200`) | `IsAdminUser` |
| `Member` | `+ Add Member` / Quick Add | Create member | `/api/v1/members/` | `POST` | None | `{ name, age, gender, phone, email?, address }` | Created `Member` (`201`) | `IsAdminUser` |
| `Member` | `#record-modal` (`Edit`) | Replace/update member | `/api/v1/members/{id}/` | `PUT` / `PATCH` | Path `id` | Full (`PUT`) or partial (`PATCH`) `Member` fields | Updated `Member` (`200`) | `IsAdminUser` |
| `Member` | `#confirm-modal` | Delete member (blocked if referenced) | `/api/v1/members/{id}/` | `DELETE` | Path `id` | None | `204 No Content` or `409 Conflict` | `IsAdminUser` |
| `Member` (360) | Member name click / `Profile` button (`#member-profile-modal`) | View member profile with subscriptions, payments, sessions, attendance, tournaments | `/api/v1/members/{id}/profile/` | `GET` | Path `id` | None | `{ member, summary, memberships[], payments[], enrollments[], attendance[], tournament_registrations[] }` (`200`) | `IsAdminUser` |
| `Staff` | Sidebar `Staff` / Search / Gender pill | List/search/filter/CRUD staff | `/api/v1/staff/` & `/api/v1/staff/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&gender=&role=&page=&export=` | `{ name, gender, phone, email?, role, salary }` | `Staff` list/object (`200`, `201`, `204`) | `IsAdminUser` |
| `Sport` | Sidebar `Sports` / Overview Sport Strip | List/search/filter (`category`)/CRUD sports | `/api/v1/sports/` & `/api/v1/sports/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&category=&sport_type=&page=&export=` | `{ sport_name, sport_type, fees, duration, description?, category }` | `Sport` list/object (`200`, `201`, `204`, `409` on FK delete) | `IsAdminUser` |
| `Coach` | Sidebar `Coaches` / Discipline pill (`sport_id`) | List/search/filter (`sport_id`, `gender`)/CRUD coaches | `/api/v1/coaches/` & `/api/v1/coaches/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&sport_id=&gender=&page=&export=` | `{ name, age, gender, phone, sport_id, experience }` | `Coach` with `sport_id` (`200`, `201`, `204`) | `IsAdminUser` |
| `Membership` | Sidebar `Membership Plans` | List/search/filter (`status`)/CRUD plans | `/api/v1/memberships/` & `/api/v1/memberships/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&status=&page=&export=` | `{ plan_name, duration, fees, start_date?, end_date?, status? }` | `Membership` list/object (`200`, `201`, `204`) | `IsAdminUser` |
| `Member_Membership` | Sidebar `Member Subscriptions` / Inline status pill | List/CRUD; clicking `Active`/`Pending`/`Expired` badge sends partial status update; selecting `membership_id`+`joining_date` auto-calculates `amount` & `expiry_date` | `/api/v1/member-memberships/` & `/api/v1/member-memberships/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&status=&member_id=&membership_id=&page=&export=` | `{ member_id, membership_id, joining_date, expiry_date, amount, status? }` | `Member_Membership` (`200`, `201`, `204`) | `IsAdminUser` |
| `Payment` | Sidebar `Payments` / Quick Add / Inline status pill | List/CRUD; marking `Paid` triggers atomic settlement of matching pending `Member_Membership`, `Session_Enrollment`, or `Tournament_Registration` | `/api/v1/payments/` & `/api/v1/payments/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&payment_status=&payment_mode=&member_id=&page=&export=` | `{ member_id, amount, payment_date, payment_mode, payment_status?, receipt_no }` | `{ ...payment, synced_note }` or `Payment` (`200`, `201`, `204`) | `IsAdminUser` |
| `Payment` (Receipt) | Row `Receipt` button (`#receipt-modal`) | Fetch printable fee receipt data | `/api/v1/payments/{id}/receipt/` | `GET` | Path `id` (`payment_id`) | None | `{ payment, member, club_issuer }` (`200`) | `IsAdminUser` |
| `Facility` | Sidebar `Facilities` / Discipline pill | List/search/filter (`sport_id`)/CRUD facilities (validates `closing_time > opening_time`) | `/api/v1/facilities/` & `/api/v1/facilities/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&sport_id=&page=&export=` | `{ facility_name, location, capacity, sport_id, opening_time, closing_time }` | `Facility` list/object (`200`, `201`, `204`) | `IsAdminUser` |
| `Equipment` | Sidebar `Equipment` / Inline `-` `+` stepper (`qty-btn`) | List/CRUD; stepper updates `quantity` immediately | `/api/v1/equipment/` & `/api/v1/equipment/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&sport_id=&equipment_condition=&page=&export=` | `{ equipment_name, sport_id, quantity, price, equipment_condition?, purchase_date? }` | `Equipment` list/object (`200`, `201`, `204`) | `IsAdminUser` |
| `Training_Session` | Sidebar `Training Sessions` / `#timetable-toggle-btn` | List/CRUD (validates facility hours & coach/facility overlap conflict) | `/api/v1/training-sessions/` & `/api/v1/training-sessions/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&sport_id=&coach_id=&facility_id=&session_date=&page=&export=` | `{ sport_id, coach_id, facility_id, session_date, session_time, duration }` | `Training_Session` including `enrolled_count` & `facility_capacity` (`200`, `201`, `204`) | `IsAdminUser` |
| `Training_Session` (Timetable) | `Weekly Timetable` view (`#session-timetable-wrap`) | Group upcoming sessions chronologically by date with capacity badges | `/api/v1/training-sessions/timetable/` | `GET` | `?sport_id=&start_date=&end_date=` | None | `{ days: [{ date, sessions[] }] }` (`200`) | `IsAdminUser` |
| `Training_Session` (Roster) | `Roll Call` button (`#rollcall-modal`) | Load enrolled members for selected session + existing attendance for date | `/api/v1/training-sessions/{id}/roster/` | `GET` | Path `id`, Query `?attendance_date=YYYY-MM-DD` | None | `{ session, attendance_date, roster: [{ member_id, member_name, phone, status, check_in_time, remarks }] }` (`200`) | `IsAdminUser` |
| `Session_Enrollment` | Sidebar `Session Enrollments` / Inline status or `payment_status` pills | List/CRUD (enforces unique active enrollment & `Facility.capacity` cap) | `/api/v1/session-enrollments/` & `/api/v1/session-enrollments/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&status=&payment_status=&session_id=&member_id=&page=&export=` | `{ member_id, session_id, enrollment_date, status?, fee, payment_status? }` | `Session_Enrollment` list/object (`200`, `201`, `204`) | `IsAdminUser` |
| `Attendance` | Sidebar `Attendance` / Inline status pill | List/CRUD single attendance records | `/api/v1/attendance/` & `/api/v1/attendance/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&status=&session_id=&member_id=&attendance_date=&page=&export=` | `{ member_id, session_id, attendance_date, status, check_in_time?, remarks? }` | `Attendance` list/object (`200`, `201`, `204`) | `IsAdminUser` |
| `Attendance` (Bulk Roll Call) | `#rollcall-save-btn` in `#rollcall-modal` | Upsert Present / Late / Absent marks + remarks for all enrolled members on a date | `/api/v1/attendance/roll-call/` | `POST` | None | `{ session_id, attendance_date, entries: [{ member_id, status, check_in_time?, remarks? }] }` | `{ saved_count, records[] }` (`200`) | `IsAdminUser` |
| `Tournament` | Sidebar `Tournaments` / Quick Add / Discipline pill | List/CRUD tournaments (`end_date >= start_date`) | `/api/v1/tournaments/` & `/api/v1/tournaments/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&sport_id=&page=&export=` | `{ tournament_name, sport_id, venue, start_date, end_date, entry_fee }` | `Tournament` list/object (`200`, `201`, `204`) | `IsAdminUser` |
| `Tournament_Registration` | Sidebar `Tournament Registrations` / Inline `payment_status` pill | List/CRUD entries (`team_name`, `payment_status`, `result`) | `/api/v1/tournament-registrations/` & `/api/v1/tournament-registrations/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `?search=&payment_status=&tournament_id=&member_id=&page=&export=` | `{ member_id, tournament_id, registration_date, team_name?, payment_status?, result? }` | `Tournament_Registration` list/object (`200`, `201`, `204`) | `IsAdminUser` |

---

## 3. Foreign-Key Dropdown Dependencies (`#record-modal`)

Whenever `#record-modal` opens (`openRecordModal()` in `src/main.js`), FK fields dynamically populate dropdowns from parent tables. Under DRF pagination, dropdowns must support `?page_size=100` (or unpaginated `?all=true`) on parent endpoints:

| Child Table Form | Required Parent Dropdown Endpoint(s) |
|---|---|
| `Coach` | `GET /api/v1/sports/?all=true` |
| `Member_Membership` | `GET /api/v1/members/?all=true`, `GET /api/v1/memberships/?all=true&status=Active` |
| `Payment` | `GET /api/v1/members/?all=true` |
| `Facility` | `GET /api/v1/sports/?all=true` |
| `Equipment` | `GET /api/v1/sports/?all=true` |
| `Training_Session` | `GET /api/v1/sports/?all=true`, `GET /api/v1/coaches/?all=true`, `GET /api/v1/facilities/?all=true` |
| `Session_Enrollment` | `GET /api/v1/members/?all=true`, `GET /api/v1/training-sessions/?all=true` |
| `Attendance` | `GET /api/v1/members/?all=true`, `GET /api/v1/training-sessions/?all=true` |
| `Tournament` | `GET /api/v1/sports/?all=true` |
| `Tournament_Registration` | `GET /api/v1/members/?all=true`, `GET /api/v1/tournaments/?all=true` |
