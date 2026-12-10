import { API_CONFIG, API_ENDPOINTS } from "../config/api.js";
import { apiClient, configureApiClient } from "./apiClient.js";
import { mockClubService } from "./mockClubService.js";

const SESSION_KEY = "scms_session_v2";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function readStorage(storage) {
  try {
    const raw = storage?.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getStoredSession() {
  const local = typeof localStorage !== "undefined" ? readStorage(localStorage) : null;
  const sess = typeof sessionStorage !== "undefined" ? readStorage(sessionStorage) : null;
  const session = local || sess;
  if (!session || !session.token) return null;

  if (session.expiresAt && Date.now() > session.expiresAt) {
    clearStoredSession();
    return null;
  }
  return session;
}

export function saveStoredSession(session, remember = true) {
  clearStoredSession();
  if (!session) return null;

  const enriched = {
    ...session,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };

  try {
    const target = remember ? localStorage : sessionStorage;
    target?.setItem(SESSION_KEY, JSON.stringify(enriched));
  } catch {
    // Ignore storage errors in private mode
  }
  return enriched;
}

export function clearStoredSession() {
  try {
    localStorage?.removeItem(SESSION_KEY);
    sessionStorage?.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function initAuthClient(onUnauthorized) {
  configureApiClient({
    getToken: () => getStoredSession()?.token || null,
    onUnauthorized: () => {
      clearStoredSession();
      if (typeof onUnauthorized === "function") onUnauthorized();
    },
  });
}

export const authService = {
  async login(email, password, remember = true) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const pass = String(password || "");

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error("Please enter a valid email address.");
    }
    if (!pass) {
      throw new Error("Please enter your password.");
    }

    const data = API_CONFIG.enableSeedData
      ? await mockClubService.login(cleanEmail, pass)
      : await apiClient.post(
          API_ENDPOINTS.AUTH.LOGIN,
          { email: cleanEmail, password: pass },
          { skipAuthRedirect: true }
        );

    return saveStoredSession({ token: data.token, user: data.user }, remember);
  },

  async logout() {
    try {
      if (API_CONFIG.enableSeedData) {
        await mockClubService.logout();
      } else {
        await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT, {}, { skipAuthRedirect: true });
      }
    } catch {
      // Always clear local session even if backend logout fails
    } finally {
      clearStoredSession();
    }
  },
};
