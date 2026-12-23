# MySQL Database Setup & Schema Mapping (`DATABASE_SETUP.md`)

## 1. Database Connectivity Configuration

Django connects to MySQL via `backend/scms_backend/settings.py` using environment variables from `.env`:
- **Engine**: `django.db.backends.mysql`
- **Drivers**: `mysqlclient==2.3.2` (with automatic pure-Python `PyMySQL==1.2.4` fallback in `backend/scms_backend/__init__.py` for Windows environments with DLL Application Control restrictions)
- **Strict SQL Mode & Charset**: `utf8mb4` and `SET sql_mode='STRICT_TRANS_TABLES'`
- **Connection Health**: `CONN_MAX_AGE=60` and `CONN_HEALTH_CHECKS=True`

## 2. Creating the MySQL Database

Run the following SQL in MySQL 8.x:
```sql
CREATE DATABASE IF NOT EXISTS sport_club_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'scms_user'@'localhost' IDENTIFIED BY 'STRONG_PASSWORD_HERE';
GRANT ALL PRIVILEGES ON sport_club_db.* TO 'scms_user'@'localhost';
FLUSH PRIVILEGES;
```
Update `.env` with `DB_NAME=sport_club_db`, `DB_USER=scms_user`, `DB_PASSWORD=...`, `DB_HOST=localhost`, `DB_PORT=3306`.

## 3. Schema Mapping & Conflict Resolution

All 14 supplied SQL tables are mapped directly in `backend/club/models.py` preserving exact `db_table` names, primary keys, foreign keys (`ON DELETE PROTECT`), `UNIQUE` constraints, defaults, and `CHECK` constraints (`Member.age > 0`, `Staff.salary >= 0`, `Coach.experience >= 0`, `Payment.amount >= 0`, `Facility.capacity > 0`, `Equipment.quantity >= 0`).

- **Why `club_google_account` (`GoogleSocialAccount`) + Django `auth_user` were added**:
  - The 14 supplied tables contain no `google_sub`, `email_verified`, or `password` columns.
  - To avoid modifying or corrupting your 14 supplied tables while adhering to Google OAuth + JWT security rules, `GoogleSocialAccount` (`db_table = "club_google_account"`) stores Google `sub`, verified email, profile picture URL, and links `OneToOne` to Django `User` plus optional `Staff` / `Member` records.

## 4. Running Migrations

- **Fresh MySQL Database**:
  ```powershell
  .\.venv\Scripts\python.exe backend\manage.py migrate
  ```
- **Pre-existing MySQL Database Already Containing the 14 Tables**:
  1. Set `DB_EXTERNALLY_MANAGED=True` in `.env` (sets `managed = False` on the 14 table models so Django will never alter or drop existing tables).
  2. Run `.\.venv\Scripts\python.exe backend\manage.py migrate` to create only Django auth, JWT blacklist, and `club_google_account` tables.
  3. Or if running initial sync with `DB_EXTERNALLY_MANAGED=False`, run `.\.venv\Scripts\python.exe backend\manage.py migrate --fake-initial`.

## 5. Verifying Connectivity

After migrating and signing in as Admin (`is_staff=True`), call:
- `GET http://localhost:8000/api/health/database/` with `Authorization: Bearer <access_token>` → expects `200 OK` `{ "status": "ok", "connected": true, "backend": "mysql" }`.
