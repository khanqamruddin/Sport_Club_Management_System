# AWS Deployment Guide — Apex Athletics (Sport Club Management System)

Deploy the complete full-stack project (**Vite Frontend + Django REST Framework Backend + MySQL 8 Database**) on **Amazon Web Services (AWS)** using a single **Ubuntu EC2** instance (**Nginx + Gunicorn**) and **Amazon RDS for MySQL**.

Serving the frontend and `/api/` from the same domain via Nginx keeps authentication fast, avoids cross-origin cookie issues, and qualifies for AWS Free Tier (`t2.micro` / `t3.micro` + `db.t3.micro`).

---

## Architecture Overview

```
Browser (HTTPS)
   │
   ▼
Nginx (Port 80 / 443 on EC2)
   ├── /assets/, /images/, /* ──► /var/www/apex-athletics/dist/ (Vite SPA)
   ├── /static/               ──► /var/www/apex-athletics/backend/staticfiles/
   └── /api/, /admin/         ──► Gunicorn 127.0.0.1:8000 (Django REST Framework)
                                     │
                                     ▼
                              Amazon RDS MySQL 8 (Port 3306, apex_athletics_db)
```

---

## Prerequisites

- An AWS account ([console.aws.amazon.com](https://console.aws.amazon.com/))
- Your project pushed to a GitHub repository (`.env`, `node_modules/`, `.venv/`, `dist/` are excluded via `.gitignore`)
- (Optional, for HTTPS & Google Sign-In in production) A domain name pointing to your EC2 Public IP (`A` record)
- (Optional, for Google Login) A Google Cloud OAuth 2.0 Web Client ID (see [AUTH.md](./AUTH.md))

---

## Step 1: Create Security Groups (Firewall Rules)

Open **AWS Console → EC2 → Network & Security → Security Groups**:

1. **Create EC2 Security Group (`apex-ec2-sg`):**
   - Inbound rules:
     - `SSH (22)` → **My IP** (never leave `0.0.0.0/0` in production if avoidable)
     - `HTTP (80)` → `0.0.0.0/0`
     - `HTTPS (443)` → `0.0.0.0/0`
2. **Create RDS Security Group (`apex-rds-sg`):**
   - Inbound rules:
     - `MYSQL/Aurora (3306)` → Source: **`apex-ec2-sg`** (strictly allows MySQL connections **only** from your EC2 server, blocking public internet access to your database)

---

## Step 2: Launch Amazon RDS MySQL Database

Open **AWS Console → RDS → Databases → Create database**:

1. Choose **Standard create** → Engine: **MySQL** (MySQL 8.0.x).
2. Template: **Free tier** (or Sandbox/Production).
3. Settings:
   - DB instance identifier: `apex-athletics-mysql`
   - Master username: `admin`
   - Master password: choose a strong password (no spaces; avoid `#` or unescaped quotes in `.env`)
4. Instance configuration: `db.t3.micro` (or `db.t4g.micro`).
5. Connectivity:
   - **Public access**: **No** (recommended — EC2 connects inside the same VPC)
   - VPC security group: select **`apex-rds-sg`**
6. Additional configuration:
   - Initial database name: **`apex_athletics_db`**
7. Click **Create database**. Wait until Status becomes **Available**, then copy the **Endpoint** (looks like `apex-athletics-mysql.xxxxxx.us-east-1.rds.amazonaws.com`).

---

## Step 3: Launch AWS EC2 Instance (Ubuntu)

Open **AWS Console → EC2 → Instances → Launch instance**:

1. Name: `apex-athletics-server`
2. OS Image: **Ubuntu Server 24.04 LTS** (64-bit x86).
3. Instance type: `t2.micro` or `t3.micro` (Free tier) — or `t3.small` for smoother builds.
4. Key pair: Create/download `.pem` key (e.g., `apex-ec2-key.pem`).
5. Network settings: Select existing security group **`apex-ec2-sg`**.
6. Storage: `20 GiB gp3` (recommended).
7. Click **Launch instance** and note your **Public IPv4 address** (consider allocating an **Elastic IP** so your IP never changes on reboot).

### Connect via SSH (from Windows PowerShell)

```powershell
ssh -i "C:\path\to\apex-ec2-key.pem" ubuntu@YOUR_EC2_PUBLIC_IP
```

---

## Step 4: Install Dependencies on EC2

Run these commands inside your EC2 Ubuntu SSH session:

```bash
# 1. Update OS & install Nginx, Python, Git, and MySQL build libraries
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx git curl python3-venv python3-dev default-libmysqlclient-dev pkg-config build-essential mysql-client

# 2. (Important on 1GB RAM Free-Tier EC2) Add 2GB swap so Vite builds never run out of memory
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# 3. Install Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v && npm -v
```

---

## Step 5: Clone Project & Configure `.env`

```bash
# 1. Create app folder and clone your GitHub repo
sudo mkdir -p /var/www/apex-athletics
sudo chown -R ubuntu:ubuntu /var/www/apex-athletics
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git /var/www/apex-athletics
cd /var/www/apex-athletics

# 2. Copy the AWS environment template
cp deploy/aws/.env.aws.example .env

# 3. Generate a strong Django SECRET_KEY
python3 -c 'import secrets; print(secrets.token_urlsafe(50))'
```

Edit `/var/www/apex-athletics/.env`:

```bash
nano /var/www/apex-athletics/.env
```

Fill in:
- `DJANGO_SECRET_KEY=` → paste the random string generated above
- `DJANGO_ALLOWED_HOSTS=` → `YOUR_EC2_PUBLIC_IP` (add your domain too once DNS points here)
- `DB_HOST=` → your Amazon RDS Endpoint (`...rds.amazonaws.com`)
- `DB_NAME=apex_athletics_db`, `DB_USER=admin`, `DB_PASSWORD=...`, `DB_PORT=3306`
- `VITE_API_BASE_URL=/api`
- `VITE_ENABLE_SEED_DATA=false`
- `VITE_GOOGLE_CLIENT_ID=` and `GOOGLE_CLIENT_ID=` → your Google Web Client ID
- `CORS_ALLOWED_ORIGINS=` & `CSRF_TRUSTED_ORIGINS=` → `http://YOUR_EC2_PUBLIC_IP` (and `https://your-domain.com` after Step 8)

### (Optional) Enable RDS SSL Verification

```bash
sudo curl -fsSL https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem -o /etc/ssl/certs/rds-global-bundle.pem
```

Then uncomment `DB_SSL_CA=/etc/ssl/certs/rds-global-bundle.pem` in `.env`.

---

## Step 6: Build Frontend, Migrate MySQL & Seed Data

```bash
cd /var/www/apex-athletics

# 1. Python virtual environment & packages (includes gunicorn + whitenoise + mysqlclient)
python3 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

# 2. Build Vite production bundle (outputs dist/)
npm ci
npm run build

# 3. Verify RDS database connection & apply migrations
.venv/bin/python backend/manage.py check
.venv/bin/python backend/manage.py migrate

# 4. Collect Django static files (/admin/ assets)
.venv/bin/python backend/manage.py collectstatic --noinput

# 5. Populate initial sports, coaches, plans, facilities, sessions, tournaments & sample members
.venv/bin/python backend/manage.py seed_club_data

# 6. Create your Admin user account (matching ADMIN_EMAIL in .env)
.venv/bin/python backend/manage.py createsuperuser --username admin --email admin@sportclub.com
```

---

## Step 7: Start Gunicorn (`systemd`) & Nginx

```bash
# 1. Install systemd service
sudo cp /var/www/apex-athletics/deploy/aws/apex-gunicorn.service /etc/systemd/system/apex-gunicorn.service
sudo chown -R www-data:www-data /var/www/apex-athletics/backend/staticfiles /var/www/apex-athletics/dist

sudo systemctl daemon-reload
sudo systemctl enable apex-gunicorn
sudo systemctl start apex-gunicorn
sudo systemctl status apex-gunicorn

# 2. Install & configure Nginx
sudo cp /var/www/apex-athletics/deploy/aws/nginx.conf /etc/nginx/sites-available/apex-athletics
sudo nano /etc/nginx/sites-available/apex-athletics   # Set server_name to your domain or EC2 IP

sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -sf /etc/nginx/sites-available/apex-athletics /etc/nginx/sites-enabled/apex-athletics
sudo nginx -t
sudo systemctl restart nginx
```

### Quick Smoke Test

```bash
curl -i http://127.0.0.1/api/health/
curl -i http://127.0.0.1/api/public-overview/
```

Open `http://YOUR_EC2_PUBLIC_IP` in your browser!

---

## Step 8: Enable Custom Domain & Free HTTPS (Required for Production + Google Sign-In)

Google Sign-In requires **HTTPS** for public domains (it only allows plain `http://localhost` during local testing).

1. **Point DNS:** In Route 53 or your domain registrar, add an `A` record for `your-domain.com` (and `www.your-domain.com`) pointing to `YOUR_EC2_PUBLIC_IP`.
2. **Install SSL Certificate with Certbot:**
   ```bash
   sudo apt install -y certbot python3-certbot-nginx
   sudo certbot --nginx -d your-domain.com -d www.your-domain.com
   ```
3. **Lock Down Production HTTPS Settings in `.env`:**
   ```env
   DJANGO_ALLOWED_HOSTS=your-domain.com,www.your-domain.com
   DJANGO_SECURE_SSL_REDIRECT=True
   JWT_COOKIE_SECURE=True
   CORS_ALLOWED_ORIGINS=https://your-domain.com,https://www.your-domain.com
   CSRF_TRUSTED_ORIGINS=https://your-domain.com,https://www.your-domain.com
   FRONTEND_URL=https://your-domain.com
   ```
4. **Update Google Cloud Console (`OAuth 2.0 Client ID`):**
   - Add `https://your-domain.com` and `https://www.your-domain.com` under **Authorized JavaScript origins**.
5. **Restart Gunicorn & Rebuild if `.env` `VITE_*` changed:**
   ```bash
   cd /var/www/apex-athletics && npm run build && sudo systemctl restart apex-gunicorn && sudo systemctl reload nginx
   ```

---

## Step 9: Future Code Updates (Redeploying)

Whenever you push new changes to GitHub, SSH into EC2 and run:

```bash
cd /var/www/apex-athletics
git pull origin main
bash deploy/aws/setup_ec2.sh
```

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `502 Bad Gateway` | Gunicorn is stopped or crashed | Check logs: `sudo journalctl -u apex-gunicorn -n 50 --no-pager` |
| `Can't connect to MySQL server on '...rds.amazonaws.com'` | RDS Security Group missing `apex-ec2-sg` on port `3306` | Verify inbound rule on `apex-rds-sg` allows `3306` from `apex-ec2-sg` |
| `DisallowedHost` / `400 Bad Request` | Host header not in `DJANGO_ALLOWED_HOSTS` | Add domain & EC2 IP to `DJANGO_ALLOWED_HOSTS` in `.env` and restart `apex-gunicorn` |
| Refresh / Logout returns `403 CSRF Failed` | Testing plain `http://` with `JWT_COOKIE_SECURE=True` or missing origin in `CSRF_TRUSTED_ORIGINS` | Match `CSRF_TRUSTED_ORIGINS` with exact browser scheme/host and use `JWT_COOKIE_SECURE=False` until HTTPS is active |
| `npm run build` killed on EC2 `t2.micro` | Out of RAM | Confirm 2GB swap file from Step 4 is active (`free -h`) |
