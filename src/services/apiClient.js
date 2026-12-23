import { API_CONFIG, buildApiUrl } from "../config/api.js";

export class ApiError extends Error {
  constructor(message, { status = 0, code = "API_ERROR", details = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let tokenProvider = () => null;
let refreshProvider = null;
let unauthorizedHandler = () => {};
let pendingRefreshPromise = null;

function readCsrfCookie() {
  if (typeof document === "undefined" || !document.cookie) return null;
  const pairs = document.cookie.split(";");
  for (const part of pairs) {
    const [k, ...rest] = part.trim().split("=");
    if (k === "csrftoken") {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}

export function configureApiClient({ getToken, onRefreshToken, onUnauthorized } = {}) {
  if (typeof getToken === "function") tokenProvider = getToken;
  if (typeof onRefreshToken === "function") refreshProvider = onRefreshToken;
  if (typeof onUnauthorized === "function") unauthorizedHandler = onUnauthorized;
}

async function runSingleFlightRefresh() {
  if (!refreshProvider) return null;
  if (!pendingRefreshPromise) {
    pendingRefreshPromise = Promise.resolve(refreshProvider()).finally(() => {
      pendingRefreshPromise = null;
    });
  }
  return pendingRefreshPromise;
}

export async function apiRequest(endpoint, options = {}) {
  const {
    method = "GET",
    body = undefined,
    headers = {},
    timeoutMs = API_CONFIG.timeoutMs,
    skipAuthRedirect = false,
    _isRetry = false,
  } = options;

  const upperMethod = String(method || "GET").toUpperCase();
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const requestHeaders = { ...headers };

  if (!isFormData && !requestHeaders["Content-Type"]) {
    requestHeaders["Content-Type"] = "application/json";
  }

  const token = tokenProvider();
  if (token && !requestHeaders.Authorization) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  if (!["GET", "HEAD", "OPTIONS", "TRACE"].includes(upperMethod) && !requestHeaders["X-CSRFToken"]) {
    const csrfToken = readCsrfCookie();
    if (csrfToken) {
      requestHeaders["X-CSRFToken"] = csrfToken;
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(buildApiUrl(endpoint), {
      method: upperMethod,
      headers: requestHeaders,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
      credentials: "include",
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeoutId);
    if (err && err.name === "AbortError") {
      throw new ApiError(
        `Request timed out after ${Math.round(timeoutMs / 1000)}s while contacting ${API_CONFIG.baseUrl}.`,
        { status: 408, code: "TIMEOUT" }
      );
    }
    throw new ApiError(
      `Unable to reach backend API at ${API_CONFIG.baseUrl}. Verify the backend server is running and CORS allows this origin.`,
      { status: 0, code: "NETWORK_OR_CORS" }
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const contentType = response.headers.get("content-type") || "";
  let payload = {};
  if (contentType.includes("application/json")) {
    payload = await response.json().catch(() => ({}));
  } else {
    const text = await response.text().catch(() => "");
    payload = text ? { message: text } : {};
  }

  if (response.status === 401) {
    if (!_isRetry && !skipAuthRedirect && refreshProvider) {
      try {
        const refreshedToken = await runSingleFlightRefresh();
        if (refreshedToken) {
          return apiRequest(endpoint, {
            ...options,
            headers: { ...headers, Authorization: `Bearer ${refreshedToken}` },
            _isRetry: true,
          });
        }
      } catch {
        // Fall through to unauthorized handling
      }
    }

    if (!skipAuthRedirect) {
      unauthorizedHandler();
    }
    throw new ApiError(
      payload.detail || payload.error || "Session expired or unauthorized. Please log in again.",
      {
        status: 401,
        code: "UNAUTHORIZED",
        details: payload,
      }
    );
  }

  if (!response.ok) {
    throw new ApiError(
      payload.detail || payload.error || payload.message || `Request failed with status ${response.status}.`,
      {
        status: response.status,
        code: "HTTP_ERROR",
        details: payload,
      }
    );
  }

  return payload;
}

export const apiClient = {
  get: (endpoint, opts) => apiRequest(endpoint, { ...opts, method: "GET" }),
  post: (endpoint, body, opts) => apiRequest(endpoint, { ...opts, method: "POST", body }),
  patch: (endpoint, body, opts) => apiRequest(endpoint, { ...opts, method: "PATCH", body }),
  put: (endpoint, body, opts) => apiRequest(endpoint, { ...opts, method: "PUT", body }),
  delete: (endpoint, opts) => apiRequest(endpoint, { ...opts, method: "DELETE" }),
};
