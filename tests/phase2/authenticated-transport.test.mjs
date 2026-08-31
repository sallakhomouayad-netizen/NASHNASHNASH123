import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ApiRequestError } = require("../../.phase1-test-dist/lib/api/errors/api-error.js");
const {
  createAuthenticatedHttpTransport,
} = require("../../.phase1-test-dist/lib/auth/session/authenticated-transport.js");
const {
  AuthSessionUnavailableError,
  createAuthSessionController,
} = require("../../.phase1-test-dist/lib/auth/session/session-controller.js");

function apiError(status, code = "TEST_ERROR") {
  return new ApiRequestError({
    kind: "api",
    status,
    code,
    message: "Request failed.",
    fieldErrors: [],
  });
}

function token(value) {
  return {
    accessToken: value,
    tokenType: "Bearer",
    accessTokenExpiresIn: 900,
    refreshTokenExpiresAt: "2030-01-01T00:00:00.000Z",
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createSession({ refresh = async () => token("new-token") } = {}) {
  const authApi = {
    login: async () => token("login-token"),
    refresh,
    logout: async () => undefined,
    logoutAll: async () => undefined,
  };
  return createAuthSessionController(authApi);
}

test("authenticated transport attaches the current Bearer token", async () => {
  const session = createSession();
  await session.bootstrap();
  const calls = [];
  const inner = {
    request: async (options) => {
      calls.push(options);
      return { ok: true };
    },
  };
  const transport = createAuthenticatedHttpTransport(inner, session);

  assert.deepEqual(await transport.request({ path: "/admin/products" }), { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].bearerToken, "new-token");
});

test("first 401 refreshes and retries exactly once with the new token", async () => {
  let refreshCalls = 0;
  const session = createSession({
    refresh: async () => token(refreshCalls++ === 0 ? "old-token" : "new-token"),
  });
  await session.bootstrap();
  const calls = [];
  const inner = {
    request: async (options) => {
      calls.push(options.bearerToken);
      if (calls.length === 1) {
        throw apiError(401, "ACCESS_TOKEN_INVALID_OR_EXPIRED");
      }
      return { ok: true };
    },
  };
  const transport = createAuthenticatedHttpTransport(inner, session);

  assert.deepEqual(await transport.request({ path: "/admin/products" }), { ok: true });
  assert.deepEqual(calls, ["old-token", "new-token"]);
  assert.equal(refreshCalls, 2);
});

test("concurrent 401 responses share one refresh and both retry with the new token", async () => {
  const recovery = deferred();
  let refreshCalls = 0;
  const session = createSession({
    refresh: async () => {
      refreshCalls += 1;
      if (refreshCalls === 1) {
        return token("old-token");
      }
      return recovery.promise;
    },
  });
  await session.bootstrap();

  const attempts = new Map();
  const inner = {
    request: async (options) => {
      const key = options.path;
      const count = (attempts.get(key) ?? 0) + 1;
      attempts.set(key, count);
      if (count === 1) {
        throw apiError(401, "ACCESS_TOKEN_INVALID_OR_EXPIRED");
      }
      assert.equal(options.bearerToken, "shared-new-token");
      return { path: key };
    },
  };
  const transport = createAuthenticatedHttpTransport(inner, session);

  const first = transport.request({ path: "/admin/products" });
  const second = transport.request({ path: "/admin/categories" });
  await Promise.resolve();
  await Promise.resolve();

  assert.equal(refreshCalls, 2);
  recovery.resolve(token("shared-new-token"));

  assert.deepEqual(await Promise.all([first, second]), [
    { path: "/admin/products" },
    { path: "/admin/categories" },
  ]);
  assert.equal(refreshCalls, 2);
  assert.equal(attempts.get("/admin/products"), 2);
  assert.equal(attempts.get("/admin/categories"), 2);
});

test("a second 401 is terminal and never loops", async () => {
  let refreshCalls = 0;
  let requestCalls = 0;
  const session = createSession({
    refresh: async () => token(`token-${++refreshCalls}`),
  });
  await session.bootstrap();
  const inner = {
    request: async () => {
      requestCalls += 1;
      throw apiError(401, "ACCESS_TOKEN_INVALID_OR_EXPIRED");
    },
  };
  const transport = createAuthenticatedHttpTransport(inner, session);

  await assert.rejects(transport.request({ path: "/admin/products" }), (error) => error.details?.status === 401);
  assert.equal(requestCalls, 2);
  assert.equal(refreshCalls, 2);
  assert.equal(session.getSnapshot().status, "unauthenticated");
});

for (const status of [400, 403, 404, 409, 429, 500]) {
  test(`${status} does not trigger authentication refresh`, async () => {
    let refreshCalls = 0;
    const session = createSession({
      refresh: async () => token(`token-${++refreshCalls}`),
    });
    await session.bootstrap();
    const baselineRefreshCalls = refreshCalls;
    const transport = createAuthenticatedHttpTransport({
      request: async () => {
        throw apiError(status);
      },
    }, session);

    await assert.rejects(transport.request({ path: "/admin/products", method: "POST" }));
    assert.equal(refreshCalls, baselineRefreshCalls);
  });
}

test("network failures do not trigger authentication refresh", async () => {
  let refreshCalls = 0;
  const session = createSession({
    refresh: async () => token(`token-${++refreshCalls}`),
  });
  await session.bootstrap();
  const baselineRefreshCalls = refreshCalls;
  const transport = createAuthenticatedHttpTransport({
    request: async () => {
      throw new Error("network down");
    },
  }, session);

  await assert.rejects(transport.request({ path: "/admin/products" }), /network down/u);
  assert.equal(refreshCalls, baselineRefreshCalls);
});

test("authenticated transport refuses requests when no in-memory token exists", async () => {
  const session = createSession();
  session.clearSession();
  const transport = createAuthenticatedHttpTransport({
    request: async () => ({ ok: true }),
  }, session);

  await assert.rejects(
    transport.request({ path: "/admin/products" }),
    AuthSessionUnavailableError,
  );
});

test("a protected request started after logout begins cannot send the old token", async () => {
  const backendLogout = deferred();
  let protectedCalls = 0;
  const authApi = {
    login: async () => token("active-token"),
    refresh: async () => token("unexpected-refresh"),
    logout: async () => backendLogout.promise,
    logoutAll: async () => undefined,
  };
  const session = createAuthSessionController(authApi);
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });
  const transport = createAuthenticatedHttpTransport({
    request: async () => {
      protectedCalls += 1;
      return { ok: true };
    },
  }, session);

  const logoutOperation = session.logout();
  await assert.rejects(
    transport.request({ path: "/admin/products" }),
    AuthSessionUnavailableError,
  );
  assert.equal(protectedCalls, 0);

  backendLogout.resolve();
  await logoutOperation;
});

test("a request that receives 401 after logout begins cannot start recovery refresh", async () => {
  const requestFailure = deferred();
  const backendLogout = deferred();
  let refreshCalls = 0;
  let protectedCalls = 0;
  const authApi = {
    login: async () => token("active-token"),
    refresh: async () => {
      refreshCalls += 1;
      return token("unexpected-refresh");
    },
    logout: async () => backendLogout.promise,
    logoutAll: async () => undefined,
  };
  const session = createAuthSessionController(authApi);
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });
  const transport = createAuthenticatedHttpTransport({
    request: async () => {
      protectedCalls += 1;
      await requestFailure.promise;
      throw apiError(401, "ACCESS_TOKEN_INVALID_OR_EXPIRED");
    },
  }, session);

  const request = transport.request({ path: "/admin/products" });
  await Promise.resolve();
  assert.equal(protectedCalls, 1);

  const logoutOperation = session.logout();
  requestFailure.resolve();
  await assert.rejects(request, AuthSessionUnavailableError);
  assert.equal(refreshCalls, 0);

  backendLogout.resolve();
  await logoutOperation;
});
