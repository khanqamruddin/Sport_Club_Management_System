import { CLUB_PROFILE, TABLE_SCHEMA, createInitialSeedData } from "../seed/clubSeedData.js";
import {
  findReferencingChild,
  syncLinkedPayment,
  validateAndNormalizeRow,
} from "../utils/validators.js";

const SEED_STORAGE_KEY = "scms_seed_store_v1";
const MEMBER_CREDS_KEY = "scms_member_creds_v1";

const DEMO_ADMIN = {
  email: "admin@sportclub.com",
  passCode: "admin7979",
  name: "Qamruddin Khan",
  role: "Administration",
  avatar: "QK",
};

let memoryMemberCreds = null;

function readMemberCreds() {
  if (memoryMemberCreds) return memoryMemberCreds;
  if (hasStorage()) {
    try {
      const saved = localStorage.getItem(MEMBER_CREDS_KEY);
      if (saved) {
        memoryMemberCreds = JSON.parse(saved);
        return memoryMemberCreds;
      }
    } catch {
      // Ignore storage errors
    }
  }
  memoryMemberCreds = {
    "aarav.sharma@example.com": "member123",
    "priya.nair@example.com": "member123",
    "rohan.verma@example.com": "member123",
    "sara.khan@example.com": "member123",
    "vikram.patel@example.com": "member123",
  };
  writeMemberCreds(memoryMemberCreds);
  return memoryMemberCreds;
}

function writeMemberCreds(creds) {
  memoryMemberCreds = creds;
  if (hasStorage()) {
    try {
      localStorage.setItem(MEMBER_CREDS_KEY, JSON.stringify(creds));
    } catch {
      // Ignore storage errors
    }
  }
}

function getInitials(name, fallbackEmail = "MB") {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (parts.length) return parts.map((p) => p[0].toUpperCase()).join("");
  return String(fallbackEmail).slice(0, 2).toUpperCase();
}

let memoryStore = null;

function hasStorage() {
  try {
    return typeof localStorage !== "undefined" && localStorage !== null;
  } catch {
    return false;
  }
}

function readSeedStore() {
  if (memoryStore) return memoryStore;
  if (hasStorage()) {
    try {
      const saved = localStorage.getItem(SEED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.Member && parsed.Sport) {
          memoryStore = parsed;
          return memoryStore;
        }
      }
    } catch {
      // Fall back to fresh seed data
    }
  }
  memoryStore = createInitialSeedData();
  writeSeedStore(memoryStore);
  return memoryStore;
}

function writeSeedStore(data) {
  memoryStore = data;
  if (hasStorage()) {
    try {
      localStorage.setItem(SEED_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota issues in restricted browsers
    }
  }
}

export function resetSeedData() {
  const fresh = createInitialSeedData();
  writeSeedStore(fresh);
  memoryMemberCreds = null;
  readMemberCreds();
  return buildMockDashboardPayload();
}

export function buildMockDashboardPayload() {
  const data = readSeedStore();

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
    tables: JSON.parse(JSON.stringify(data)),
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
    isSeedMode: true,
  };
}

export const mockClubService = {
  async login(email, password) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const pass = String(password || "");
    if (!cleanEmail || !cleanEmail.includes("@")) {
      throw new Error("Please enter a valid email address.");
    }
    if (!pass) {
      throw new Error("Please enter your password.");
    }

    if (cleanEmail === DEMO_ADMIN.email) {
      if (pass !== DEMO_ADMIN.passCode) {
        throw new Error("Invalid credentials. Please check your email and password.");
      }
      return {
        token: `seed-demo-token-${Date.now()}`,
        user: {
          email: DEMO_ADMIN.email,
          name: DEMO_ADMIN.name,
          role: DEMO_ADMIN.role,
          is_admin: true,
          avatar: DEMO_ADMIN.avatar,
        },
        isSeedMode: true,
      };
    }

    const data = readSeedStore();
    const member = (data.Member || []).find((m) => String(m.email || "").toLowerCase() === cleanEmail);
    const creds = readMemberCreds();
    if (member && creds[cleanEmail] && creds[cleanEmail] === pass) {
      return {
        token: `seed-member-token-${member.member_id}-${Date.now()}`,
        user: {
          email: member.email,
          name: member.name,
          role: "Member",
          is_admin: false,
          member_id: member.member_id,
          profile_complete: true,
          avatar: getInitials(member.name, cleanEmail),
        },
        isSeedMode: true,
      };
    }

    throw new Error("Invalid credentials. Please check your email and password.");
  },

  async signupMember(payload) {
    const cleanEmail = String(payload?.email || "").trim().toLowerCase();
    const pass = String(payload?.password || "");
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error("Please enter a valid email address.");
    }
    if (pass.length < 6) {
      throw new Error("Password must be at least 6 characters long.");
    }
    const data = readSeedStore();
    if (
      cleanEmail === DEMO_ADMIN.email ||
      (data.Staff || []).some((s) => String(s.email || "").toLowerCase() === cleanEmail)
    ) {
      throw new Error("Staff/Admin emails cannot register via member sign up.");
    }
    const member = (data.Member || []).find((m) => String(m.email || "").toLowerCase() === cleanEmail);
    if (!member) {
      throw new Error("Entered email does not exist in the club Member directory. Contact Administration first.");
    }
    const creds = readMemberCreds();
    if (creds[cleanEmail]) {
      throw new Error("An account with this email is already activated. Please log in instead.");
    }

    creds[cleanEmail] = pass;
    writeMemberCreds(creds);

    return {
      token: `seed-member-token-${member.member_id}-${Date.now()}`,
      user: {
        email: member.email,
        name: member.name,
        role: "Member",
        is_admin: false,
        member_id: member.member_id,
        profile_complete: true,
        avatar: getInitials(member.name, cleanEmail),
      },
      isSeedMode: true,
    };
  },

  async loginMember(email, password) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const pass = String(password || "");
    if (!cleanEmail || !cleanEmail.includes("@")) {
      throw new Error("Please enter a valid email address.");
    }
    if (!pass) {
      throw new Error("Please enter your password.");
    }
    if (cleanEmail === DEMO_ADMIN.email) {
      throw new Error("Please use the Admin Login tab for administration access.");
    }

    const data = readSeedStore();
    const member = (data.Member || []).find((m) => String(m.email || "").toLowerCase() === cleanEmail);
    if (!member) {
      throw new Error("No member account found for this email. Please Sign Up first.");
    }

    const creds = readMemberCreds();
    const expectedPass = creds[cleanEmail];
    if (!expectedPass || expectedPass !== pass) {
      throw new Error("Invalid member email or password.");
    }

    return {
      token: `seed-member-token-${member.member_id}-${Date.now()}`,
      user: {
        email: member.email,
        name: member.name,
        role: "Member",
        is_admin: false,
        member_id: member.member_id,
        profile_complete: true,
        avatar: getInitials(member.name, cleanEmail),
      },
      isSeedMode: true,
    };
  },

  async getMyMemberDashboard(memberId) {
    const id = Number(memberId);
    const data = readSeedStore();
    const member = (data.Member || []).find((m) => m.member_id === id);
    if (!member) {
      throw new Error("Member profile not found.");
    }

    const planById = new Map((data.Membership || []).map((p) => [p.membership_id, p]));
    const sportById = new Map((data.Sport || []).map((s) => [s.sport_id, s]));
    const coachById = new Map((data.Coach || []).map((c) => [c.coach_id, c]));
    const facilityById = new Map((data.Facility || []).map((f) => [f.facility_id, f]));
    const sessionById = new Map((data.Training_Session || []).map((s) => [s.session_id, s]));
    const tourneyById = new Map((data.Tournament || []).map((t) => [t.tournament_id, t]));

    const subs = (data.Member_Membership || [])
      .filter((s) => s.member_id === id)
      .map((s) => {
        const plan = planById.get(s.membership_id);
        return {
          ...s,
          plan_name: plan?.plan_name || `Plan #${s.membership_id}`,
          duration: plan?.duration || 30,
        };
      });

    const payments = (data.Payment || []).filter((p) => p.member_id === id);
    const enrollments = (data.Session_Enrollment || [])
      .filter((e) => e.member_id === id)
      .map((e) => {
        const sess = sessionById.get(e.session_id);
        return {
          ...e,
          sport_name: sportById.get(sess?.sport_id)?.sport_name || "Athletics",
          coach_name: coachById.get(sess?.coach_id)?.name || "Club Coach",
          facility_name: facilityById.get(sess?.facility_id)?.facility_name || "Club Arena",
          session_date: sess?.session_date || "",
          session_time: sess?.session_time || "",
        };
      });

    const attendance = (data.Attendance || [])
      .filter((a) => a.member_id === id)
      .map((a) => {
        const sess = sessionById.get(a.session_id);
        return {
          ...a,
          sport_name: sportById.get(sess?.sport_id)?.sport_name || "Athletics",
          facility_name: facilityById.get(sess?.facility_id)?.facility_name || "Club Arena",
        };
      });

    const tournamentRegistrations = (data.Tournament_Registration || [])
      .filter((tr) => tr.member_id === id)
      .map((tr) => {
        const t = tourneyById.get(tr.tournament_id);
        return {
          ...tr,
          tournament_name: t?.tournament_name || `Tournament #${tr.tournament_id}`,
          sport_name: sportById.get(t?.sport_id)?.sport_name || "Athletics",
          venue: t?.venue || "",
          start_date: t?.start_date || "",
          end_date: t?.end_date || "",
        };
      });

    const totalPaid = payments
      .filter((p) => p.payment_status === "Paid")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    return {
      profile_complete: true,
      member: { ...member },
      summary: {
        activePlans: subs.filter((s) => s.status === "Active").length,
        totalPaid,
        pendingPayments: payments.filter((p) => p.payment_status === "Pending").length,
        sessionsEnrolled: enrollments.length,
        attendancePresent: attendance.filter((a) => a.status === "Present").length,
        attendanceTotal: attendance.length,
        tournamentsJoined: tournamentRegistrations.length,
      },
      memberships: subs,
      payments,
      enrollments,
      attendance,
      tournamentRegistrations,
      isSeedMode: true,
    };
  },

  async updateMyMemberProfile(memberId, body) {
    const id = Number(memberId);
    const data = readSeedStore();
    const idx = (data.Member || []).findIndex((m) => m.member_id === id);
    if (idx === -1) throw new Error("Member profile not found.");
    const current = data.Member[idx];
    const updated = validateAndNormalizeRow(
      "Member",
      {
        ...current,
        ...body,
        email: current.email,
      },
      data,
      TABLE_SCHEMA,
      id
    );
    data.Member[idx] = { member_id: id, ...updated };
    writeSeedStore(data);
    return {
      member: data.Member[idx],
      user: {
        email: data.Member[idx].email,
        name: data.Member[idx].name,
        role: "Member",
        is_admin: false,
        member_id: id,
        profile_complete: true,
        avatar: getInitials(data.Member[idx].name, data.Member[idx].email),
      },
      isSeedMode: true,
    };
  },

  async logout() {
    return { ok: true };
  },

  async getPublicOverview() {
    const data = readSeedStore();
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
      isSeedMode: true,
    };
  },

  async getDashboard() {
    return buildMockDashboardPayload();
  },

  async createRecord(tableName, body) {
    const def = TABLE_SCHEMA[tableName];
    if (!def) throw new Error(`Unknown table "${tableName}".`);

    const data = readSeedStore();
    const normalized = validateAndNormalizeRow(tableName, body, data, TABLE_SCHEMA);
    const maxId = data[tableName].reduce((m, r) => Math.max(m, Number(r[def.pk]) || 0), 0);
    const newRow = { [def.pk]: maxId + 1, ...normalized };
    data[tableName].push(newRow);
    const syncedNote = tableName === "Payment" ? syncLinkedPayment(newRow, data) : null;
    writeSeedStore(data);
    return { record: newRow, syncedNote, dashboard: buildMockDashboardPayload(), isSeedMode: true };
  },

  async updateRecord(tableName, id, body) {
    const def = TABLE_SCHEMA[tableName];
    if (!def) throw new Error(`Unknown table "${tableName}".`);

    const rowId = Number(id);
    const data = readSeedStore();
    const idx = data[tableName].findIndex((r) => r[def.pk] === rowId);
    if (idx === -1) throw new Error(`${tableName} #${rowId} not found.`);

    const updated = validateAndNormalizeRow(tableName, body, data, TABLE_SCHEMA, rowId);
    data[tableName][idx] = { [def.pk]: rowId, ...updated };
    const syncedNote = tableName === "Payment" ? syncLinkedPayment(data[tableName][idx], data) : null;
    writeSeedStore(data);
    return { record: data[tableName][idx], syncedNote, dashboard: buildMockDashboardPayload(), isSeedMode: true };
  },

  async deleteRecord(tableName, id) {
    const def = TABLE_SCHEMA[tableName];
    if (!def) throw new Error(`Unknown table "${tableName}".`);

    const rowId = Number(id);
    const data = readSeedStore();
    const idx = data[tableName].findIndex((r) => r[def.pk] === rowId);
    if (idx === -1) throw new Error(`${tableName} #${rowId} not found.`);

    const ref = findReferencingChild(tableName, rowId, data, TABLE_SCHEMA);
    if (ref) {
      throw new Error(`Cannot delete ${tableName} #${rowId}: referenced by ${ref.childTable} (#${ref.childPk}).`);
    }

    data[tableName].splice(idx, 1);
    writeSeedStore(data);
    return { deletedId: rowId, dashboard: buildMockDashboardPayload(), isSeedMode: true };
  },

  async saveRollCall({ session_id, attendance_date, entries }) {
    const sessionId = Number(session_id);
    const attDate = String(attendance_date || "").trim();
    const rows = Array.isArray(entries) ? entries : [];

    if (!Number.isInteger(sessionId) || !attDate || !rows.length) {
      throw new Error("session_id, attendance_date, and at least one member entry are required.");
    }

    const data = readSeedStore();
    if (!data.Training_Session.some((s) => s.session_id === sessionId)) {
      throw new Error(`Training_Session #${sessionId} not found.`);
    }

    let nextAttId = data.Attendance.reduce((m, r) => Math.max(m, Number(r.attendance_id) || 0), 0) + 1;
    let savedCount = 0;

    for (const entry of rows) {
      const memberId = Number(entry.member_id);
      const status = String(entry.status || "Present").trim();
      if (!["Present", "Absent", "Late"].includes(status)) {
        throw new Error(`Invalid attendance status "${status}".`);
      }
      if (!data.Member.some((m) => m.member_id === memberId)) {
        throw new Error(`Invalid member_id ${memberId}.`);
      }

      const existing = data.Attendance.find(
        (a) => a.session_id === sessionId && a.member_id === memberId && a.attendance_date === attDate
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
          attendance_date: attDate,
          status,
          check_in_time: checkIn,
          remarks,
        });
      }
      savedCount++;
    }

    writeSeedStore(data);
    return { savedCount, dashboard: buildMockDashboardPayload(), isSeedMode: true };
  },
};
