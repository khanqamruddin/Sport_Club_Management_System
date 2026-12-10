import { env } from "./env.js";

export const API_CONFIG = Object.freeze({
  baseUrl: env.apiBaseUrl,
  timeoutMs: env.apiTimeoutMs,
  enableSeedData: env.enableSeedData,
});

export const API_ENDPOINTS = Object.freeze({
  HEALTH: "/health",
  PUBLIC_OVERVIEW: "/public-overview",
  AUTH: Object.freeze({
    LOGIN: "/login",
    LOGOUT: "/logout",
  }),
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
