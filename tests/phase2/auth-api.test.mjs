import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ApiRequestError } = require("../../.phase1-test-dist/lib/api/errors/api-error.js");
const { createAuthApi } = require("../../.phase1-test-dist/features/auth/api/auth-api.js");
const {
  AUTH_RELAY_BASE_PATH,
  AUTH_RELAY_OPERATIONS,
} = require("../../.phase1-test-dist/lib/auth/relay/relay-operations.js");

const tokenResponse = {
  accessToken: "access-token",
  tokenType: "Bearer",
  accessTokenExpiresIn: 900,
  refreshTokenExpiresAt: "2030-01-01T00:00:00.000Z",
};

function createTransport(result = tokenResponse) {
  const calls = [];
  return {
    calls,
    transport: {
      request: async (options) => {
        calls.push(options);
        return result;
      },
    },
  };
}

// Every cookie-bearing auth operation is addressed through the same-origin auth
// relay, because the backend refresh cookie is `Secure; SameSite=Lax` and a
// browser will neither store nor send it cross-site over plain HTTP. The
// credential mode is therefore `same-origin` rather than `include`.

test("login uses the relay endpoint, JSON DTO, and same-origin cookie participation", async () => {
  const { calls, transport } = createTransport();
  const api = createAuthApi(transport);
  const request = { email: "admin@example.com", password: "secret" };
  const controller = new AbortController();

  assert.deepEqual(await api.login(request, controller.signal), tokenResponse);
  assert.deepEqual(calls[0], {
    path: "/login",
    method: "POST",
    credentials: "same-origin",
    body: request,
    signal: controller.signal,
  });
});

test("refresh uses cookie credentials and bypasses any authenticated replay wrapper", async () => {
  const { calls, transport } = createTransport();
  const api = createAuthApi(transport);

  await api.refresh();

  assert.deepEqual(calls[0], {
    path: "/refresh",
    method: "POST",
    credentials: "same-origin",
  });
  assert.equal(calls[0].bearerToken, undefined);
});

test("logout uses the refresh-cookie credential mode and expects no response body", async () => {
  const { calls, transport } = createTransport(undefined);
  const api = createAuthApi(transport);

  await api.logout();

  assert.deepEqual(calls[0], {
    path: "/logout",
    method: "POST",
    credentials: "same-origin",
    responseType: "none",
  });
});

test("logout-all remains explicit and uses Bearer plus cookie credentials", async () => {
  const { calls, transport } = createTransport(undefined);
  const api = createAuthApi(transport);

  await api.logoutAll("access-token");

  assert.deepEqual(calls[0], {
    path: "/logout-all",
    method: "POST",
    credentials: "same-origin",
    bearerToken: "access-token",
    responseType: "none",
  });
});

test("password change sends the verification token with Bearer and expects no body", async () => {
  const { calls, transport } = createTransport(undefined);
  const api = createAuthApi(transport);
  const request = { verificationToken: "verification", newPassword: "a-long-password" };

  await api.changePassword(request, "access-token");

  assert.deepEqual(calls[0], {
    path: "/password/change",
    method: "POST",
    credentials: "same-origin",
    bearerToken: "access-token",
    body: request,
    responseType: "none",
  });
});

test("malformed successful token payload is rejected as a safe protocol error", async () => {
  const { transport } = createTransport({ accessToken: "only-one-field" });
  const api = createAuthApi(transport);

  await assert.rejects(
    api.refresh(),
    (error) => error instanceof ApiRequestError && error.details.kind === "protocol",
  );
});

test("relay base plus Auth API paths resolve to same-origin relay routes", async () => {
  const { createHttpTransport } = require("../../.phase1-test-dist/lib/api/transport/http-transport.js");
  const { createApiConfig } = require("../../.phase1-test-dist/lib/api/config/api-config.js");
  const urls = [];
  const fetchImpl = async (input) => {
    urls.push(String(input));
    return new Response(JSON.stringify(tokenResponse), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  const transport = createHttpTransport(
    createApiConfig(AUTH_RELAY_BASE_PATH),
    fetchImpl,
  );
  const api = createAuthApi(transport);

  await api.login({ email: "admin@example.com", password: "not-a-real-secret" });
  await api.refresh();

  assert.deepEqual(urls, ["/api/auth/login", "/api/auth/refresh"]);
  assert.equal(urls.some((url) => url.includes("/apis/")), false);
});

test("relay operations map to the exact backend OpenAPI auth endpoints", () => {
  // This is what the original direct-transport assertion protected: the exact
  // upstream paths, and never `/apis`. The relay is now what composes them.
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(AUTH_RELAY_OPERATIONS).map(([name, spec]) => [
        name,
        spec.backendPath,
      ]),
    ),
    {
      login: "/admin/auth/login",
      refresh: "/admin/auth/refresh",
      logout: "/admin/auth/logout",
      "logout-all": "/admin/auth/logout-all",
      "password-change": "/admin/auth/password/change",
    },
  );

  for (const spec of Object.values(AUTH_RELAY_OPERATIONS)) {
    assert.equal(spec.backendPath.includes("/apis/"), false);
  }
});

test("backend /api base plus relay backend paths resolve to the exact OpenAPI endpoints", () => {
  const { joinApiUrl } = require("../../.phase1-test-dist/lib/api/config/api-config.js");
  const { createBackendApiConfig } = require("../../.phase1-test-dist/lib/api/config/backend-api-config.js");
  const config = createBackendApiConfig("http://backend.example.test:3500/api");

  assert.deepEqual(
    [
      joinApiUrl(config.baseUrl, AUTH_RELAY_OPERATIONS.login.backendPath),
      joinApiUrl(config.baseUrl, AUTH_RELAY_OPERATIONS.refresh.backendPath),
    ],
    [
      "http://backend.example.test:3500/api/admin/auth/login",
      "http://backend.example.test:3500/api/admin/auth/refresh",
    ],
  );
});
