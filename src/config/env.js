function readRawEnv() {
  const viteEnv = typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : {};
  const nodeEnv = typeof process !== "undefined" && process.env ? process.env : {};
  return { ...nodeEnv, ...viteEnv };
}

export function getEnvConfig(overrides = {}) {
  const raw = { ...readRawEnv(), ...overrides };

  const rawBaseUrl = String(raw.VITE_API_BASE_URL || "http://localhost:8000/api").trim();
  const apiBaseUrl = rawBaseUrl.replace(/\/+$/, "");

  const parsedTimeout = Number(raw.VITE_API_TIMEOUT_MS);
  const apiTimeoutMs = Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 10000;

  const seedFlag = raw.VITE_ENABLE_SEED_DATA;
  const enableSeedData =
    seedFlag === undefined || seedFlag === null || seedFlag === ""
      ? true
      : String(seedFlag).trim().toLowerCase() === "true";

  return Object.freeze({
    apiBaseUrl,
    apiTimeoutMs,
    enableSeedData,
    mode: String(raw.MODE || raw.NODE_ENV || "development"),
  });
}

export const env = getEnvConfig();
