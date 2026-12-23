# Database Schema to API Mapping (`API_SCHEMA_MAPPING.md`)

**Source of Truth**: 14 MySQL DDL tables supplied in prompt vs. existing frontend definitions in `src/seed/clubSeedData.js` and `src/utils/validators.js`.

---

## 1. Entity Relationship Overview

All 14 tables fall into 4 architectural groups matching the dashboard navigation:

1. **People (`Member`, `Staff`, `Coach`)**:
   - `Coach.sport_id` → `Sport.sport_id` (`Many-to-One`, `ON DELETE RESTRICT`)
   - `Member` is the central transactional entity referenced by 5 child tables.
   - `Staff` is standalone (no FK columns); admin authentication requires mapping to Django's auth system (not stored directly inside `Staff` columns).
2. **Programs & Plans (`Sport`, `Membership`, `Member_Membership`)**:
   - `Member` ↔ `Membership` is a **Many-to-Many (M:N)** relationship bridged by `Member_Membership` (carries `joining_date`, `expiry_date`, `amount`, `status`).
   - `Sport` is referenced by 5 child tables: `Coach`, `Facility`, `Equipment`, `Training_Session`, `Tournament`.
3. **Operations & Training (`Facility`, `Equipment`, `Training_Session`, `Session_Enrollment`, `Attendance`)**:
   - `Training_Session` resolves a **3-way M:N** scheduling link between `Sport` × `Coach` × `Facility` (`sport_id`, `coach_id`, `facility_id`).
   - `Member` ↔ `Training_Session` has **two distinct M:N bridge tables**:
     - `Session_Enrollment` (registration, fee, payment status, enrollment status)
     - `Attendance` (daily session presence, check-in timestamp, remarks)
4. **Finance & Competitions (`Payment`, `Tournament`, `Tournament_Registration`)**:
   - `Payment` (`Many-to-One` → `Member`). No SQL FK to invoices/enrollments/registrations, though the app applies heuristic settlement matching when `payment_status = 'Paid'`.
   - `Tournament` (`Many-to-One` → `Sport`).
   - `Member` ↔ `Tournament` is a **Many-to-Many (M:N)** relationship bridged by `Tournament_Registration` (carries `registration_date`, `team_name`, `payment_status`, `result`).

---

## 2. Detailed Schema & Endpoint Mapping Table

### Table 1: `Member`
- **PK**: `member_id` (INT AI)
- **Columns & Constraints**:
  - Required (`NOT NULL`): `name` (`VARCHAR(50)`), `age` (`INT CHECK (age > 0)`), `gender` (`VARCHAR(10)`), `phone` (`VARCHAR(15) UNIQUE`), `address` (`VARCHAR(100)`)
  - Optional (`NULL`): `email` (`VARCHAR(50) UNIQUE`)
- **Outgoing FKs**: None
- **Incoming Child References (`PROTECT` on delete)**: `Member_Membership`, `Payment`, `Session_Enrollment`, `Attendance`, `Tournament_Registration`
- **Mapped DRF Endpoints**:
  - `GET /api/v1/members/` (List, search, gender filter, CSV export)
  - `GET /api/v1/members/{member_id}/` (Retrieve)
  - `POST /api/v1/members/` (Create)
  - `PUT /api/v1/members/{member_id}/` (Full Update)
  - `PATCH /api/v1/members/{member_id}/` (Partial Update)
  - `DELETE /api/v1/members/{member_id}/` (Delete — returns `409 Conflict` if referenced)
  - `GET /api/v1/members/{member_id}/profile/` (Custom Member 360 aggregation across 5 child tables)

### Table 2: `Staff`
- **PK**: `staff_id` (INT AI)
- **Columns & Constraints**:
  - Required: `name` (`VARCHAR(50)`), `gender` (`VARCHAR(10)`), `phone` (`VARCHAR(15) UNIQUE`), `role` (`VARCHAR(30)`), `salary` (`DECIMAL(10,2) CHECK (salary >= 0)`)
  - Optional: `email` (`VARCHAR(50) UNIQUE`)
- **Relationships**: None in SQL DDL
- **Mapped DRF Endpoints**:
  - `GET /api/v1/staff/`, `GET /api/v1/staff/{staff_id}/`, `POST /api/v1/staff/`, `PUT /api/v1/staff/{staff_id}/`, `PATCH /api/v1/staff/{staff_id}/`, `DELETE /api/v1/staff/{staff_id}/`

### Table 3: `Sport`
- **PK**: `sport_id` (INT AI)
- **Columns & Constraints**:
  - Required: `sport_name` (`VARCHAR(50) UNIQUE`), `sport_type` (`VARCHAR(30)`), `fees` (`DECIMAL(10,2)`), `duration` (`INT`), `category` (`VARCHAR(30)`)
  - Optional: `description` (`VARCHAR(100)`)
- **Incoming Child References (`PROTECT` on delete)**: `Coach`, `Facility`, `Equipment`, `Training_Session`, `Tournament`
- **Mapped DRF Endpoints**:
  - `GET /api/v1/sports/`, `GET /api/v1/sports/{sport_id}/`, `POST /api/v1/sports/`, `PUT /api/v1/sports/{sport_id}/`, `PATCH /api/v1/sports/{sport_id}/`, `DELETE /api/v1/sports/{sport_id}/`
  - Public Read Projection: Included in `GET /api/v1/public/overview/`

### Table 4: `Coach`
- **PK**: `coach_id` (INT AI)
- **Columns & Constraints**:
  - Required: `name` (`VARCHAR(50)`), `age` (`INT` — *frontend applies `min: 18`*), `gender` (`VARCHAR(10)`), `phone` (`VARCHAR(15) UNIQUE`), `sport_id` (`INT FK`), `experience` (`INT CHECK (experience >= 0)`)
- **Relationships**: Many-to-One → `Sport`; referenced by `Training_Session` (`PROTECT`)
- **Mapped DRF Endpoints**:
  - `GET /api/v1/coaches/`, `GET /api/v1/coaches/{coach_id}/`, `POST /api/v1/coaches/`, `PUT /api/v1/coaches/{coach_id}/`, `PATCH /api/v1/coaches/{coach_id}/`, `DELETE /api/v1/coaches/{coach_id}/`
  - Public Read Projection: Sanitized fields (`coach_id`, `name`, `experience`, `sport_name` — omitting `phone` & `age`) in `GET /api/v1/public/overview/`

### Table 5: `Membership`
- **PK**: `membership_id` (INT AI)
- **Columns & Constraints**:
  - Required: `plan_name` (`VARCHAR(30) UNIQUE`), `duration` (`INT`), `fees` (`DECIMAL(10,2)`)
  - Optional / Default: `start_date` (`DATE`), `end_date` (`DATE`), `status` (`VARCHAR(20) DEFAULT 'Active'`)
- **Incoming Child References**: `Member_Membership` (`PROTECT`)
- **Mapped DRF Endpoints**:
  - `GET /api/v1/memberships/`, `GET /api/v1/memberships/{membership_id}/`, `POST /api/v1/memberships/`, `PUT /api/v1/memberships/{membership_id}/`, `PATCH /api/v1/memberships/{membership_id}/`, `DELETE /api/v1/memberships/{membership_id}/`
  - Public Read Projection: Active plans (`status='Active'`) in `GET /api/v1/public/overview/`

### Table 6: `Member_Membership`
- **PK**: `record_id` (INT AI)
- **Columns & Constraints**:
  - Required: `member_id` (`INT FK`), `membership_id` (`INT FK`), `joining_date` (`DATE`), `expiry_date` (`DATE`), `amount` (`DECIMAL(10,2)`)
  - Default: `status` (`VARCHAR(20) DEFAULT 'Active'`)
- **Business Validation**: `expiry_date >= joining_date`; frontend auto-fills `amount` (`Membership.fees`) and `expiry_date` (`joining_date + Membership.duration days`)
- **Mapped DRF Endpoints**:
  - `GET /api/v1/member-memberships/`, `GET /api/v1/member-memberships/{record_id}/`, `POST /api/v1/member-memberships/`, `PUT /api/v1/member-memberships/{record_id}/`, `PATCH /api/v1/member-memberships/{record_id}/`, `DELETE /api/v1/member-memberships/{record_id}/`

### Table 7: `Payment`
- **PK**: `payment_id` (INT AI)
- **Columns & Constraints**:
  - Required: `member_id` (`INT FK`), `amount` (`DECIMAL(10,2) CHECK (amount >= 0)`), `payment_date` (`DATE`), `payment_mode` (`VARCHAR(20)`), `receipt_no` (`VARCHAR(30) UNIQUE`)
  - Default: `payment_status` (`VARCHAR(20) DEFAULT 'Pending'`)
- **Side Effects (`syncLinkedPayment`)**: Creating/updating a `Payment` with `payment_status='Paid'` settles matching pending `Member_Membership`, `Session_Enrollment`, or `Tournament_Registration` for the same `member_id` and `amount`.
- **Mapped DRF Endpoints**:
  - `GET /api/v1/payments/`, `GET /api/v1/payments/{payment_id}/`, `POST /api/v1/payments/`, `PUT /api/v1/payments/{payment_id}/`, `PATCH /api/v1/payments/{payment_id}/`, `DELETE /api/v1/payments/{payment_id}/`
  - `GET /api/v1/payments/{payment_id}/receipt/` (Printable receipt view with member info)

### Table 8: `Facility`
- **PK**: `facility_id` (INT AI)
- **Columns & Constraints**:
  - Required: `facility_name` (`VARCHAR(50)`), `location` (`VARCHAR(50)`), `capacity` (`INT CHECK (capacity > 0)`), `sport_id` (`INT FK`), `opening_time` (`TIME`), `closing_time` (`TIME`)
- **Business Validation**: `closing_time > opening_time`; referenced by `Training_Session` (`PROTECT`)
- **Mapped DRF Endpoints**:
  - `GET /api/v1/facilities/`, `GET /api/v1/facilities/{facility_id}/`, `POST /api/v1/facilities/`, `PUT /api/v1/facilities/{facility_id}/`, `PATCH /api/v1/facilities/{facility_id}/`, `DELETE /api/v1/facilities/{facility_id}/`
  - Public Read Projection: Included in `GET /api/v1/public/overview/`

### Table 9: `Equipment`
- **PK**: `equipment_id` (INT AI)
- **Columns & Constraints**:
  - Required: `equipment_name` (`VARCHAR(50)`), `sport_id` (`INT FK`), `quantity` (`INT CHECK (quantity >= 0)`), `price` (`DECIMAL(10,2)`)
  - Optional / Default: `equipment_condition` (`VARCHAR(30) DEFAULT 'Good'`), `purchase_date` (`DATE`)
- **Mapped DRF Endpoints**:
  - `GET /api/v1/equipment/`, `GET /api/v1/equipment/{equipment_id}/`, `POST /api/v1/equipment/`, `PUT /api/v1/equipment/{equipment_id}/`, `PATCH /api/v1/equipment/{equipment_id}/` (supports inline `+/-` quantity updates), `DELETE /api/v1/equipment/{equipment_id}/`

### Table 10: `Training_Session`
- **PK**: `session_id` (INT AI)
- **Columns & Constraints**:
  - Required: `sport_id` (`INT FK`), `coach_id` (`INT FK`), `facility_id` (`INT FK`), `session_date` (`DATE`), `session_time` (`TIME`), `duration` (`INT`)
- **Business Validation**:
  - Must fall strictly inside `Facility.opening_time` – `Facility.closing_time`.
  - No overlapping time window `[session_time, session_time + duration)` on same `session_date` sharing either `facility_id` or `coach_id`.
- **Incoming Child References**: `Session_Enrollment`, `Attendance` (`PROTECT`)
- **Mapped DRF Endpoints**:
  - `GET /api/v1/training-sessions/`, `GET /api/v1/training-sessions/{session_id}/`, `POST /api/v1/training-sessions/`, `PUT /api/v1/training-sessions/{session_id}/`, `PATCH /api/v1/training-sessions/{session_id}/`, `DELETE /api/v1/training-sessions/{session_id}/`
  - `GET /api/v1/training-sessions/timetable/` (Grouped calendar timetable view)
  - `GET /api/v1/training-sessions/{session_id}/roster/` (Roll-call roster modal)
  - Public Read Projection: Joined `sport_name`, `coach_name`, `facility_name` in `GET /api/v1/public/overview/`

### Table 11: `Session_Enrollment`
- **PK**: `enrollment_id` (INT AI)
- **Columns & Constraints**:
  - Required: `member_id` (`INT FK`), `session_id` (`INT FK`), `enrollment_date` (`DATE`), `fee` (`DECIMAL(10,2)`)
  - Defaults: `status` (`VARCHAR(20) DEFAULT 'Enrolled'`), `payment_status` (`VARCHAR(20) DEFAULT 'Pending'`)
- **Business Validation**:
  - Prevents duplicate active enrollment (`member_id`, `session_id`, `status='Enrolled'`).
  - Enforces count of `status='Enrolled'` records `< Facility.capacity`.
- **Mapped DRF Endpoints**:
  - `GET /api/v1/session-enrollments/`, `GET /api/v1/session-enrollments/{enrollment_id}/`, `POST /api/v1/session-enrollments/`, `PUT /api/v1/session-enrollments/{enrollment_id}/`, `PATCH /api/v1/session-enrollments/{enrollment_id}/`, `DELETE /api/v1/session-enrollments/{enrollment_id}/`

### Table 12: `Attendance`
- **PK**: `attendance_id` (INT AI)
- **Columns & Constraints**:
  - Required: `member_id` (`INT FK`), `session_id` (`INT FK`), `attendance_date` (`DATE`), `status` (`VARCHAR(20)`)
  - Optional: `check_in_time` (`TIME`), `remarks` (`VARCHAR(100)`)
- **Mapped DRF Endpoints**:
  - `GET /api/v1/attendance/`, `GET /api/v1/attendance/{attendance_id}/`, `POST /api/v1/attendance/`, `PUT /api/v1/attendance/{attendance_id}/`, `PATCH /api/v1/attendance/{attendance_id}/`, `DELETE /api/v1/attendance/{attendance_id}/`
  - `POST /api/v1/attendance/roll-call/` (Batch upsert for `session_id` + `attendance_date` + `entries[]`)

### Table 13: `Tournament`
- **PK**: `tournament_id` (INT AI)
- **Columns & Constraints**:
  - Required: `tournament_name` (`VARCHAR(50)`), `sport_id` (`INT FK`), `venue` (`VARCHAR(50)`), `start_date` (`DATE`), `end_date` (`DATE`), `entry_fee` (`DECIMAL(10,2)`)
- **Business Validation**: `end_date >= start_date`; referenced by `Tournament_Registration` (`PROTECT`)
- **Mapped DRF Endpoints**:
  - `GET /api/v1/tournaments/`, `GET /api/v1/tournaments/{tournament_id}/`, `POST /api/v1/tournaments/`, `PUT /api/v1/tournaments/{tournament_id}/`, `PATCH /api/v1/tournaments/{tournament_id}/`, `DELETE /api/v1/tournaments/{tournament_id}/`
  - Public Read Projection: Included in `GET /api/v1/public/overview/`

### Table 14: `Tournament_Registration`
- **PK**: `registration_id` (INT AI)
- **Columns & Constraints**:
  - Required: `member_id` (`INT FK`), `tournament_id` (`INT FK`), `registration_date` (`DATE`)
  - Optional / Default: `team_name` (`VARCHAR(50)`), `payment_status` (`VARCHAR(20) DEFAULT 'Pending'`), `result` (`VARCHAR(30)`)
- **Mapped DRF Endpoints**:
  - `GET /api/v1/tournament-registrations/`, `GET /api/v1/tournament-registrations/{registration_id}/`, `POST /api/v1/tournament-registrations/`, `PUT /api/v1/tournament-registrations/{registration_id}/`, `PATCH /api/v1/tournament-registrations/{registration_id}/`, `DELETE /api/v1/tournament-registrations/{registration_id}/`
