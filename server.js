import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { CLUB_PROFILE, TABLE_SCHEMA } from "./src/seed/clubSeedData.js";
import {
  findReferencingChild,
  syncLinkedPayment,
  validateAndNormalizeRow,
} from "./src/utils/validators.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 8000;
const DIST_DIR = path.join(__dirname, "dist");
const DATA_FILE = path.join(__dirname, "data", "club-data.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
};

const ADMIN_ACCOUNT = {
  email: String(process.env.ADMIN_EMAIL || "admin@sportclub.com").toLowerCase(),
  password: String(process.env.ADMIN_PASSWORD || "admin7979"),
  name: "Qamruddin Khan",
  role: "Administration",
  avatar: "QK",
};

const activeTokens = new Map();

function readClubData() {
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function writeClubData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
  });
  res.end(body);
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error("Request payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function getAuthToken(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  return header.slice(7).trim();
}

function requireAuth(req, res) {
  const token = getAuthToken(req);
  if (!token || !activeTokens.has(token)) {
    sendJson(res, 401, { error: "Authentication required. Please log in." });
    return null;
  }
  return activeTokens.get(token);
}

function buildPublicOverviewPayload() {
  const data = readClubData();
  const sportById = new Map(data.Sport.map((s) => [s.sport_id, s]));
  const coachById = new Map(data.Coach.map((c) => [c.coach_id, c]));
  const facilityById = new Map(data.Facility.map((f) => [f.facility_id, f]));

  return {
    club: CLUB_PROFILE,
    sports: data.Sport,
    membershipPlans: data.Membership.filter((m) => m.status === "Active"),
    coaches: data.Coach.map((c) => ({
      coach_id: c.coach_id,
      name: c.name,
      experience: c.experience,
      sport_name: sportById.get(c.sport_id)?.sport_name || "Athletics",
    })),
    facilities: data.Facility.map((f) => ({
      facility_id: f.facility_id,
      facility_name: f.facility_name,
      location: f.location,
      capacity: f.capacity,
      opening_time: f.opening_time,
      closing_time: f.closing_time,
      sport_name: sportById.get(f.sport_id)?.sport_name || "Multi-Sport",
    })),
    trainingSessions: data.Training_Session.map((s) => ({
      session_id: s.session_id,
      sport_name: sportById.get(s.sport_id)?.sport_name || "Athletics",
      coach_name: coachById.get(s.coach_id)?.name || "Club Coach",
      facility_name: facilityById.get(s.facility_id)?.facility_name || "Main Arena",
      session_date: s.session_date,
      session_time: s.session_time,
      duration: s.duration,
    })),
    tournaments: data.Tournament.map((t) => ({
      tournament_id: t.tournament_id,
      tournament_name: t.tournament_name,
      sport_name: sportById.get(t.sport_id)?.sport_name || "Athletics",
      venue: t.venue,
      start_date: t.start_date,
      end_date: t.end_date,
      entry_fee: t.entry_fee,
    })),
    stats: {
      totalMembers: data.Member.length,
      totalSports: data.Sport.length,
      totalCoaches: data.Coach.length,
      totalSessions: data.Training_Session.length,
      totalTournaments: data.Tournament.length,
      totalFacilities: data.Facility.length,
    },
  };
}

function buildDashboardPayload() {
  const data = readClubData();

  const paidRevenue = data.Payment.filter((p) => p.payment_status === "Paid").reduce(
    (sum, p) => sum + Number(p.amount || 0),
    0
  );
  const pendingPayments = data.Payment.filter((p) => p.payment_status === "Pending").length;
  const activeSubscriptions = data.Member_Membership.filter((m) => m.status === "Active").length;
  const totalEquipmentUnits = data.Equipment.reduce((sum, e) => sum + Number(e.quantity || 0), 0);
  const presentAttendance = data.Attendance.filter((a) => a.status === "Present").length;

  const sportBreakdown = data.Sport.map((sport) => ({
    sport_id: sport.sport_id,
    sport_name: sport.sport_name,
    coaches: data.Coach.filter((c) => c.sport_id === sport.sport_id).length,
    sessions: data.Training_Session.filter((s) => s.sport_id === sport.sport_id).length,
    facilities: data.Facility.filter((f) => f.sport_id === sport.sport_id).length,
  }));

  return {
    schema: TABLE_SCHEMA,
    tables: data,
    metrics: {
      totalMembers: data.Member.length,
      activeSubscriptions,
      totalStaffAndCoaches: data.Staff.length + data.Coach.length,
      totalCoaches: data.Coach.length,
      totalFacilities: data.Facility.length,
      totalSessions: data.Training_Session.length,
      totalTournaments: data.Tournament.length,
      totalEquipmentUnits,
      paidRevenue,
      pendingPayments,
      presentAttendance,
      totalAttendance: data.Attendance.length,
    },
    sportBreakdown,
  };
}

async function handleApi(req, res, pathname) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    });
    res.end();
    return;
  }

  if (req.method === "GET" && pathname === "/api/health") {
    sendJson(res, 200, { status: "ok", app: "Sport_Club_Management_System" });
    return;
  }

  if (req.method === "GET" && pathname === "/api/public-overview") {
    sendJson(res, 200, buildPublicOverviewPayload());
    return;
  }

  if (req.method === "POST" && pathname === "/api/login") {
    try {
      const body = await parseJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");

      if (!email || !email.includes("@")) {
        sendJson(res, 400, { error: "Please enter a valid email address." });
        return;
      }
      if (!password) {
        sendJson(res, 400, { error: "Please enter your password." });
        return;
      }
      if (email !== ADMIN_ACCOUNT.email || password !== ADMIN_ACCOUNT.password) {
        sendJson(res, 401, { error: "Invalid credentials. Only Administration login is permitted." });
        return;
      }

      const user = {
        email: ADMIN_ACCOUNT.email,
        name: ADMIN_ACCOUNT.name,
        role: ADMIN_ACCOUNT.role,
        avatar: ADMIN_ACCOUNT.avatar,
      };

      const token = crypto.randomBytes(24).toString("hex");
      activeTokens.set(token, user);
      sendJson(res, 200, { token, user });
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  if (req.method === "POST" && (pathname === "/api/logout" || pathname === "/api/auth/logout" || pathname === "/api/auth/logout/")) {
    const token = getAuthToken(req);
    if (token) activeTokens.delete(token);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "GET" && pathname === "/api/dashboard") {
    if (!requireAuth(req, res)) return;
    sendJson(res, 200, buildDashboardPayload());
    return;
  }

  if (req.method === "POST" && pathname === "/api/attendance/roll-call") {
    if (!requireAuth(req, res)) return;
    try {
      const body = await parseJsonBody(req);
      const sessionId = Number(body.session_id);
      const attendanceDate = String(body.attendance_date || "").trim();
      const entries = Array.isArray(body.entries) ? body.entries : [];

      if (!Number.isInteger(sessionId) || !attendanceDate || !entries.length) {
        sendJson(res, 400, { error: "session_id, attendance_date, and at least one member entry are required." });
        return;
      }

      const data = readClubData();
      if (!data.Training_Session.some((s) => s.session_id === sessionId)) {
        sendJson(res, 404, { error: `Training_Session #${sessionId} not found.` });
        return;
      }

      let nextAttId = data.Attendance.reduce((m, r) => Math.max(m, Number(r.attendance_id) || 0), 0) + 1;
      let savedCount = 0;

      for (const entry of entries) {
        const memberId = Number(entry.member_id);
        const status = String(entry.status || "Present").trim();
        if (!["Present", "Absent", "Late"].includes(status)) {
          sendJson(res, 400, { error: `Invalid attendance status "${status}".` });
          return;
        }
        if (!data.Member.some((m) => m.member_id === memberId)) {
          sendJson(res, 400, { error: `Invalid member_id ${memberId}.` });
          return;
        }

        const existing = data.Attendance.find(
          (a) => a.session_id === sessionId && a.member_id === memberId && a.attendance_date === attendanceDate
        );
        const checkIn = entry.check_in_time ? String(entry.check_in_time).trim() : null;
        const remarks = entry.remarks ? String(entry.remarks).trim().slice(0, 100) : null;

        if (existing) {
          existing.status = status;
          existing.check_in_time = checkIn;
          existing.remarks = remarks;
        } else {
          data.Attendance.push({
            attendance_id: nextAttId++,
            member_id: memberId,
            session_id: sessionId,
            attendance_date: attendanceDate,
            status,
            check_in_time: checkIn,
            remarks,
          });
        }
        savedCount++;
      }

      writeClubData(data);
      sendJson(res, 200, { savedCount, dashboard: buildDashboardPayload() });
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  const tableMatch = pathname.match(/^\/api\/tables\/([A-Za-z_]+)(?:\/(\d+))?$/);
  if (tableMatch) {
    if (!requireAuth(req, res)) return;
    const tableName = tableMatch[1];
    const rowId = tableMatch[2] ? Number(tableMatch[2]) : null;
    const def = TABLE_SCHEMA[tableName];

    if (!def) {
      sendJson(res, 404, { error: `Unknown table "${tableName}".` });
      return;
    }

    if (req.method === "POST" && rowId === null) {
      try {
        const body = await parseJsonBody(req);
        const data = readClubData();
        const normalized = validateAndNormalizeRow(tableName, body, data, TABLE_SCHEMA);
        const maxId = data[tableName].reduce((m, r) => Math.max(m, Number(r[def.pk]) || 0), 0);
        const newRow = { [def.pk]: maxId + 1, ...normalized };
        data[tableName].push(newRow);
        const syncedNote = tableName === "Payment" ? syncLinkedPayment(newRow, data) : null;
        writeClubData(data);
        sendJson(res, 201, { record: newRow, syncedNote, dashboard: buildDashboardPayload() });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    if (req.method === "PATCH" && rowId !== null) {
      try {
        const body = await parseJsonBody(req);
        const data = readClubData();
        const idx = data[tableName].findIndex((r) => r[def.pk] === rowId);
        if (idx === -1) {
          sendJson(res, 404, { error: `${tableName} #${rowId} not found.` });
          return;
        }
        const updated = validateAndNormalizeRow(tableName, body, data, TABLE_SCHEMA, rowId);
        data[tableName][idx] = { [def.pk]: rowId, ...updated };
        const syncedNote = tableName === "Payment" ? syncLinkedPayment(data[tableName][idx], data) : null;
        writeClubData(data);
        sendJson(res, 200, { record: data[tableName][idx], syncedNote, dashboard: buildDashboardPayload() });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    if (req.method === "DELETE" && rowId !== null) {
      const data = readClubData();
      const idx = data[tableName].findIndex((r) => r[def.pk] === rowId);
      if (idx === -1) {
        sendJson(res, 404, { error: `${tableName} #${rowId} not found.` });
        return;
      }
      const ref = findReferencingChild(tableName, rowId, data, TABLE_SCHEMA);
      if (ref) {
        sendJson(res, 409, {
          error: `Cannot delete ${tableName} #${rowId}: referenced by ${ref.childTable} (#${ref.childPk}).`,
        });
        return;
      }
      data[tableName].splice(idx, 1);
      writeClubData(data);
      sendJson(res, 200, { deletedId: rowId, dashboard: buildDashboardPayload() });
      return;
    }
  }

  sendJson(res, 404, { error: "API route not found." });
}

function serveBuiltStatic(res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Frontend dist/ not built yet. Run `npm run build` or `npm run dev`.");
    return;
  }

  const safePath = pathname === "/" ? "/index.html" : pathname;
  const resolved = path.normalize(path.join(DIST_DIR, safePath));
  if (!resolved.startsWith(DIST_DIR)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  let filePath = resolved;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, "index.html");
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = decodeURIComponent(url.pathname);

  if (pathname.startsWith("/api/")) {
    handleApi(req, res, pathname);
    return;
  }

  serveBuiltStatic(res, pathname);
});

server.listen(PORT, () => {
  console.log(`Optional local backend API running at http://localhost:${PORT}/api`);
});
