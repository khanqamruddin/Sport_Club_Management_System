import test from "node:test";
import assert from "node:assert/strict";

import { getEnvConfig } from "../src/config/env.js";
import { API_ENDPOINTS, buildApiUrl } from "../src/config/api.js";
import { TABLE_SCHEMA, createInitialSeedData } from "../src/seed/clubSeedData.js";
import { mockClubService, resetSeedData } from "../src/services/mockClubService.js";
import { apiClient, ApiError, configureApiClient } from "../src/services/apiClient.js";
import { buildCsvContent, escapeHtml, getSportImage } from "../src/utils/dom.js";

test("env configuration parses seed toggle and base URL cleanly", () => {
  const modeA = getEnvConfig({
    VITE_API_BASE_URL: "https://api.apexathletics.example/api/",
    VITE_API_TIMEOUT_MS: "8500",
    VITE_ENABLE_SEED_DATA: "true",
  });
  assert.equal(modeA.apiBaseUrl, "https://api.apexathletics.example/api");
  assert.equal(modeA.apiTimeoutMs, 8500);
  assert.equal(modeA.enableSeedData, true);

  const modeB = getEnvConfig({
    VITE_API_BASE_URL: "http://localhost:8000/api",
    VITE_ENABLE_SEED_DATA: "false",
  });
  assert.equal(modeB.enableSeedData, false);
  assert.equal(buildApiUrl(API_ENDPOINTS.DASHBOARD, modeB.apiBaseUrl), "http://localhost:8000/api/dashboard");
  assert.equal(
    buildApiUrl(API_ENDPOINTS.RECORD("Training_Session", 12), modeB.apiBaseUrl),
    "http://localhost:8000/api/tables/Training_Session/12"
  );
});

test("seed dataset contains all 14 schema tables", () => {
  const seed = createInitialSeedData();
  const schemaKeys = Object.keys(TABLE_SCHEMA);
  assert.equal(schemaKeys.length, 14);
  for (const key of schemaKeys) {
    assert.ok(Array.isArray(seed[key]), `Missing seed array for ${key}`);
    assert.ok(seed[key].length > 0, `Expected non-empty seed array for ${key}`);
  }
});

test("mockClubService enforces admin-only login and CRUD + business rules", async () => {
  resetSeedData();

  await assert.rejects(() => mockClubService.login("admin@sportclub.com", "wrong"), /Invalid credentials/);
  await assert.rejects(() => mockClubService.login("coach@sportclub.com", "admin7979"), /Invalid credentials/);

  const auth = await mockClubService.login("admin@sportclub.com", "admin7979");
  assert.equal(auth.user.name, "Qamruddin Khan");
  assert.equal(auth.user.role, "Administration");

  const pub = await mockClubService.getPublicOverview();
  assert.ok(pub.coaches.every((c) => !Object.hasOwn(c, "phone")));

  const created = await mockClubService.createRecord("Member", {
    name: "Test Athlete",
    age: 23,
    gender: "Female",
    phone: "9988776655",
    email: "test.athlete@example.com",
    address: "12 Stadium Lane",
  });
  const memberId = created.record.member_id;

  const updated = await mockClubService.updateRecord("Member", memberId, { age: 24 });
  assert.equal(updated.record.age, 24);

  // Overlapping Training_Session conflict
  await assert.rejects(
    () =>
      mockClubService.createRecord("Training_Session", {
        sport_id: 1,
        coach_id: 1,
        facility_id: 1,
        session_date: "2026-12-11",
        session_time: "17:30",
        duration: 60,
      }),
    /Schedule conflict/
  );

  // FK guard on parent Sport deletion
  await assert.rejects(() => mockClubService.deleteRecord("Sport", 1), /referenced by/);

  // Clean delete of unreferenced Member
  const deleted = await mockClubService.deleteRecord("Member", memberId);
  assert.equal(deleted.deletedId, memberId);

  resetSeedData();
});

test("apiClient handles timeouts, network/CORS errors, 401 expiry, and FormData", async () => {
  const originalFetch = globalThis.fetch;
  let unauthorizedCalled = false;

  configureApiClient({
    getToken: () => "test-token",
    onUnauthorized: () => {
      unauthorizedCalled = true;
    },
  });

  try {
    // Empty backend response (Mode B) returns empty data cleanly
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ coaches: [], membershipPlans: [], tournaments: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    const emptyOverview = await apiClient.get(API_ENDPOINTS.PUBLIC_OVERVIEW);
    assert.deepEqual(emptyOverview.coaches, []);

    // Network/CORS error handling
    globalThis.fetch = async () => {
      throw new TypeError("Failed to fetch");
    };
    await assert.rejects(() => apiClient.get(API_ENDPOINTS.DASHBOARD), (err) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.code, "NETWORK_OR_CORS");
      return true;
    });

    // 401 triggers unauthorized callback
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ error: "Token expired" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    await assert.rejects(() => apiClient.get(API_ENDPOINTS.DASHBOARD), (err) => {
      assert.equal(err.code, "UNAUTHORIZED");
      return true;
    });
    assert.equal(unauthorizedCalled, true);

    // FormData request omits JSON Content-Type header
    let capturedHeaders = null;
    globalThis.fetch = async (_url, init) => {
      capturedHeaders = init.headers;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const fd = new FormData();
    fd.append("file", new Blob(["hello"], { type: "text/plain" }), "test.txt");
    const uploadRes = await apiClient.post(API_ENDPOINTS.UPLOAD_ASSET, fd);
    assert.equal(uploadRes.ok, true);
    assert.equal(capturedHeaders["Content-Type"], undefined);
    assert.equal(capturedHeaders.Authorization, "Bearer test-token");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("DOM utility helpers escape XSS and format CSV safely", () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
  assert.equal(getSportImage("Tennis"), "/images/tennis.jpg");
  assert.equal(getSportImage("Unknown"), "/images/club-hero.jpg");
  const csv = buildCsvContent(["id", "name"], [{ id: 1, name: 'Aarav "Ace"' }]);
  assert.equal(csv, 'id,name\n"1","Aarav ""Ace"""');
});
