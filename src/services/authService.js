import { API_CONFIG, API_ENDPOINTS } from "../config/api.js";
import { apiClient, configureApiClient } from "./apiClient.js";
import { mockClubService } from "./mockClubService.js";

const SESSION_META_KEY = "scms_session_meta_v3";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

// Keep access token strictly in JS memory; refresh token lives in an HttpOnly cookie on the backend.
let memoryAccessToken = null;
let memoryUser = null;

function readStorage(storage) {
  try {
    const raw = storage?.getItem(SESSION_META_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getStoredSession() {
  if (memoryUser && (memoryAccessToken || API_CONFIG.enableSeedData)) {
    return {
      token: memoryAccessToken || "seed-active",
      user: memoryUser,
    };
  }

  const local = typeof localStorage !== "undefined" ? readStorage(localStorage) : null;
  const sess = typeof sessionStorage !== "undefined" ? readStorage(sessionStorage) : null;
  const meta = local || sess;
  if (!meta || !meta.user) return null;

  if (meta.expiresAt && Date.now() > meta.expiresAt) {
    clearStoredSession();
    return null;
  }

  memoryUser = meta.user;
  if (API_CONFIG.enableSeedData && meta.seedToken) {
    memoryAccessToken = meta.seedToken;
    return { token: meta.seedToken, user: meta.user };
  }

  // In backend mode, return session metadata (access token will be refreshed from HttpOnly cookie).
  return { token: memoryAccessToken, user: meta.user, needsRefresh: !memoryAccessToken };
}

export function saveStoredSession(session, remember = true) {
  clearStoredSession();
  if (!session || !session.user) return null;

  const token = session.access || session.token || null;
  memoryAccessToken = token;
  memoryUser = session.user;

  const persisted = {
    user: session.user,
    expiresAt: Date.now() + SESSION_TTL_MS,
    ...(API_CONFIG.enableSeedData && token ? { seedToken: token } : {}),
  };

  try {
    const target = remember ? localStorage : sessionStorage;
    target?.setItem(SESSION_META_KEY, JSON.stringify(persisted));
  } catch {
    // Ignore storage errors in private mode
  }

  return { token: memoryAccessToken, user: memoryUser };
}

export function clearStoredSession() {
  memoryAccessToken = null;
  memoryUser = null;
  try {
    localStorage?.removeItem(SESSION_META_KEY);
    sessionStorage?.removeItem(SESSION_META_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function refreshAccessToken() {
  if (API_CONFIG.enableSeedData) return null;
  const data = await apiClient.post(
    API_ENDPOINTS.AUTH.REFRESH,
    {},
    { skipAuthRedirect: true, _isRetry: true }
  );
  const newAccess = data?.access || data?.token || null;
  if (newAccess) {
    memoryAccessToken = newAccess;
  }
  return newAccess;
}

export function initAuthClient(onUnauthorized) {
  configureApiClient({
    getToken: () => memoryAccessToken,
    onRefreshToken: refreshAccessToken,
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

    return saveStoredSession({ token: data.access || data.token, user: data.user }, remember);
  },

  async loginMember(email, password, remember = true) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const pass = String(password || "");

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error("Please enter a valid email address.");
    }
    if (!pass) {
      throw new Error("Please enter your password.");
    }

    const data = API_CONFIG.enableSeedData
      ? await mockClubService.loginMember(cleanEmail, pass)
      : await apiClient.post(
          API_ENDPOINTS.AUTH.MEMBER_LOGIN,
          { email: cleanEmail, password: pass },
          { skipAuthRedirect: true }
        );

    return saveStoredSession({ token: data.access || data.token, user: data.user }, remember);
  },

  async signupMember(payload, remember = true) {
    const cleanEmail = String(payload?.email || "").trim().toLowerCase();
    const pass = String(payload?.password || "");

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error("Please enter a valid email address.");
    }
    if (!pass || pass.length < 6) {
      throw new Error("Password must be at least 6 characters.");
    }

    const requestBody = {
      email: cleanEmail,
      password: pass,
    };

    const data = API_CONFIG.enableSeedData
      ? await mockClubService.signupMember(requestBody)
      : await apiClient.post(API_ENDPOINTS.AUTH.MEMBER_SIGNUP, requestBody, { skipAuthRedirect: true });

    return saveStoredSession({ token: data.access || data.token, user: data.user }, remember);
  },

  async loginWithGoogle(idToken, remember = true) {
    if (API_CONFIG.enableSeedData) {
      throw new Error(
        "Google Sign-In requires Backend Mode (VITE_ENABLE_SEED_DATA=false) and valid Google OAuth / Django credentials."
      );
    }
    if (!idToken || typeof idToken !== "string") {
      throw new Error("Google sign-in did not return a valid ID token.");
    }

    const data = await apiClient.post(
      API_ENDPOINTS.AUTH.GOOGLE,
      { id_token: idToken },
      { skipAuthRedirect: true }
    );

    return saveStoredSession({ token: data.access || data.token, user: data.user }, remember);
  },

  async restoreSession() {
    if (API_CONFIG.enableSeedData) {
      return getStoredSession();
    }
    if (memoryAccessToken && memoryUser) {
      return { token: memoryAccessToken, user: memoryUser };
    }
    try {
      const access = await refreshAccessToken();
      if (!access) {
        clearStoredSession();
        return null;
      }
      const me = await apiClient.get(API_ENDPOINTS.AUTH.ME, { skipAuthRedirect: true });
      if (me?.user) {
        return saveStoredSession({ token: access, user: me.user }, true);
      }
      return null;
    } catch {
      clearStoredSession();
      return null;
    }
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
