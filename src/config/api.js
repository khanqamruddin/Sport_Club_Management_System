import { env } from "./env.js";

export const API_CONFIG = Object.freeze({
  baseUrl: env.apiBaseUrl,
  timeoutMs: env.apiTimeoutMs,
  enableSeedData: env.enableSeedData,
  googleClientId: env.googleClientId,
});

export const API_ENDPOINTS = Object.freeze({
  HEALTH: "/health/",
  DB_HEALTH: "/health/database/",
  PUBLIC_OVERVIEW: "/public-overview",
  AUTH: Object.freeze({
    LOGIN: "/login",
    MEMBER_SIGNUP: "/auth/member/signup/",
    MEMBER_LOGIN: "/auth/member/login/",
    GOOGLE: "/auth/google/",
    REFRESH: "/auth/token/refresh/",
    VERIFY: "/auth/token/verify/",
    ME: "/auth/me/",
    MY_PROFILE: "/auth/me/profile/",
    LOGOUT: "/auth/logout/",
  }),
  MY_DASHBOARD: "/v1/my/dashboard/",
  DASHBOARD: "/dashboard",
  RECORDS: (tableName) => `/tables/${encodeURIComponent(tableName)}`,
  RECORD: (tableName, id) => `/tables/${encodeURIComponent(tableName)}/${encodeURIComponent(id)}`,
  ATTENDANCE_ROLL_CALL: "/attendance/roll-call",
  UPLOAD_ASSET: "/assets/upload",
});

export function buildApiUrl(endpoint, baseUrl = API_CONFIG.baseUrl) {
  const cleanBase = String(baseUrl || "").replace(/\/+$/, "");
  const cleanPath = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${cleanBase}${cleanPath}`;
}
