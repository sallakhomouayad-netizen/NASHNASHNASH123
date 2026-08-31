import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  AuthSessionUnavailableError,
  createAuthSessionController,
} = require("../../.phase1-test-dist/lib/auth/session/session-controller.js");

function token(value, expiresIn = 900) {
  return {
    accessToken: value,
    tokenType: "Bearer",
    accessTokenExpiresIn: expiresIn,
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

function createAuthApi(overrides = {}) {
  return {
    login: async () => token("login-token"),
    refresh: async () => token("refresh-token"),
    logout: async () => undefined,
    logoutAll: async () => undefined,
    ...overrides,
  };
}

test("session starts in bootstrapping with no access token", () => {
  const session = createAuthSessionController(createAuthApi());
  assert.deepEqual(session.getSnapshot(), { status: "bootstrapping" });
  assert.equal(session.getAccessToken(), undefined);
});

test("bootstrap refresh success stores the access token in memory", async () => {
  let refreshCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    refresh: async () => {
      refreshCalls += 1;
      return token("boot-token");
    },
  }));

  await session.bootstrap();
  await session.bootstrap();

  assert.equal(refreshCalls, 1);
  assert.equal(session.getAccessToken(), "boot-token");
  assert.equal(session.getSnapshot().status, "authenticated");
});

test("failed bootstrap refresh clears the session deterministically", async () => {
  const session = createAuthSessionController(createAuthApi({
    refresh: async () => {
      throw new Error("refresh failed");
    },
  }));

  await session.bootstrap();

  assert.equal(session.getAccessToken(), undefined);
  assert.equal(session.getSnapshot().status, "unauthenticated");
});

test("login success stores only the in-memory access token", async () => {
  const session = createAuthSessionController(createAuthApi({
    login: async ({ email }) => token(`token:${email}`),
  }));
  session.clearSession();

  await session.login({ email: "admin@example.com", password: "secret" });

  assert.equal(session.getAccessToken(), "token:admin@example.com");
  assert.equal(session.getSnapshot().status, "authenticated");
});

test("logout attempts backend revocation before clearing local authentication", async () => {
  const session = createAuthSessionController(createAuthApi({
    logout: async () => {
      assert.equal(session.getSnapshot().status, "authenticated");
      assert.equal(session.getAccessToken(), undefined);
    },
  }));
  await session.bootstrap();

  const result = await session.logout();

  assert.equal(result.serverRevocationSucceeded, true);
  assert.equal(session.getAccessToken(), undefined);
  assert.equal(session.getSnapshot().status, "unauthenticated");
});

test("logout clears local authentication even when backend logout fails", async () => {
  const session = createAuthSessionController(createAuthApi({
    logout: async () => {
      throw new Error("network down");
    },
  }));
  await session.bootstrap();

  const result = await session.logout();

  assert.equal(result.serverRevocationSucceeded, false);
  assert.ok(result.error instanceof Error);
  assert.equal(session.getAccessToken(), undefined);
  assert.equal(session.getSnapshot().status, "unauthenticated");
});

test("simultaneous refresh consumers trigger exactly one backend refresh", async () => {
  const refresh = deferred();
  let calls = 0;
  const session = createAuthSessionController(createAuthApi({
    refresh: async () => {
      calls += 1;
      return refresh.promise;
    },
  }));

  const first = session.refresh();
  const second = session.refresh();
  const third = session.refresh();
  refresh.resolve(token("shared-token"));

  assert.deepEqual(await Promise.all([first, second, third]), [
    "shared-token",
    "shared-token",
    "shared-token",
  ]);
  assert.equal(calls, 1);
});

test("failed single-flight refresh rejects all waiters and clears session", async () => {
  const refresh = deferred();
  let calls = 0;
  const session = createAuthSessionController(createAuthApi({
    refresh: async () => {
      calls += 1;
      return refresh.promise;
    },
  }));

  const first = session.refresh();
  const second = session.refresh();
  refresh.reject(new Error("expired"));

  await assert.rejects(first, /expired/u);
  await assert.rejects(second, /expired/u);
  assert.equal(calls, 1);
  assert.equal(session.getSnapshot().status, "unauthenticated");
});

test("a later refresh can run after the previous single-flight operation settles", async () => {
  let calls = 0;
  const session = createAuthSessionController(createAuthApi({
    refresh: async () => token(`token-${++calls}`),
  }));

  assert.equal(await session.refresh(), "token-1");
  assert.equal(await session.refresh(), "token-2");
  assert.equal(calls, 2);
});

test("a stale 401 reuses a token already refreshed by another request", async () => {
  let refreshCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    refresh: async () => token(`token-${++refreshCalls}`),
  }));

  await session.bootstrap();
  const failedToken = session.getAccessToken();
  await session.refresh();

  assert.equal(await session.recoverAfterUnauthorized(failedToken), "token-2");
  assert.equal(refreshCalls, 2);
});

test("logout waits for an in-flight refresh before revoking and clearing the session", async () => {
  const refresh = deferred();
  let logoutCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    refresh: async () => refresh.promise,
    logout: async () => {
      logoutCalls += 1;
    },
  }));

  const refreshOperation = session.refresh();
  const logoutOperation = session.logout();
  await Promise.resolve();
  assert.equal(logoutCalls, 0);

  refresh.resolve(token("rotated-before-logout"));
  assert.equal(await refreshOperation, "rotated-before-logout");
  const result = await logoutOperation;

  assert.equal(result.serverRevocationSucceeded, true);
  assert.equal(logoutCalls, 1);
  assert.equal(session.getAccessToken(), undefined);
  assert.equal(session.getSnapshot().status, "unauthenticated");
});

test("logout-all uses the captured Bearer token then clears local state", async () => {
  let receivedToken;
  const session = createAuthSessionController(createAuthApi({
    logoutAll: async (accessToken) => {
      receivedToken = accessToken;
      assert.equal(session.getSnapshot().status, "authenticated");
      assert.equal(session.getAccessToken(), undefined);
    },
  }));
  await session.bootstrap();

  const result = await session.logoutAll();

  assert.equal(result.serverRevocationSucceeded, true);
  assert.equal(receivedToken, "refresh-token");
  assert.equal(session.getAccessToken(), undefined);
  assert.equal(session.getSnapshot().status, "unauthenticated");
});

test("logout establishes a synchronous barrier that rejects new refresh operations", async () => {
  const backendLogout = deferred();
  let refreshCalls = 0;
  let logoutCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    login: async () => token("active-token"),
    refresh: async () => {
      refreshCalls += 1;
      return token("unexpected-refresh");
    },
    logout: async () => {
      logoutCalls += 1;
      return backendLogout.promise;
    },
  }));
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });

  const logoutOperation = session.logout();

  await assert.rejects(session.refresh(), AuthSessionUnavailableError);
  assert.equal(refreshCalls, 0);
  assert.equal(session.getAccessToken(), undefined);

  await Promise.resolve();
  await Promise.resolve();
  assert.equal(logoutCalls, 1);
  backendLogout.resolve();
  assert.equal((await logoutOperation).serverRevocationSucceeded, true);
});

test("401 recovery cannot start refresh after logout begins", async () => {
  const backendLogout = deferred();
  let refreshCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    login: async () => token("active-token"),
    refresh: async () => {
      refreshCalls += 1;
      return token("unexpected-refresh");
    },
    logout: async () => backendLogout.promise,
  }));
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });
  const failedToken = session.getAccessToken();

  const logoutOperation = session.logout();
  await assert.rejects(
    session.recoverAfterUnauthorized(failedToken),
    AuthSessionUnavailableError,
  );
  assert.equal(refreshCalls, 0);

  backendLogout.resolve();
  await logoutOperation;
});

test("no late refresh can start while backend logout is pending", async () => {
  const backendLogout = deferred();
  let refreshCalls = 0;
  let logoutCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    login: async () => token("active-token"),
    refresh: async () => {
      refreshCalls += 1;
      return token("unexpected-refresh");
    },
    logout: async () => {
      logoutCalls += 1;
      return backendLogout.promise;
    },
  }));
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });

  const logoutOperation = session.logout();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(logoutCalls, 1);

  await assert.rejects(session.refresh(), AuthSessionUnavailableError);
  assert.equal(refreshCalls, 0);

  backendLogout.resolve();
  await logoutOperation;
  assert.equal(session.getSnapshot().status, "unauthenticated");
});

test("an existing refresh completes before logout-all and supplies its newest Bearer token", async () => {
  const refresh = deferred();
  let receivedToken;
  let refreshCalls = 0;
  let logoutAllCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    login: async () => token("old-token"),
    refresh: async () => {
      refreshCalls += 1;
      return refresh.promise;
    },
    logoutAll: async (accessToken) => {
      logoutAllCalls += 1;
      receivedToken = accessToken;
    },
  }));
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });

  const refreshOperation = session.refresh();
  const logoutAllOperation = session.logoutAll();
  await Promise.resolve();
  assert.equal(logoutAllCalls, 0);

  refresh.resolve(token("rotated-before-logout-all"));
  assert.equal(await refreshOperation, "rotated-before-logout-all");
  const result = await logoutAllOperation;

  assert.equal(refreshCalls, 1);
  assert.equal(logoutAllCalls, 1);
  assert.equal(receivedToken, "rotated-before-logout-all");
  assert.equal(result.serverRevocationSucceeded, true);
  assert.equal(session.getAccessToken(), undefined);
  assert.equal(session.getSnapshot().status, "unauthenticated");
});

test("logout-all blocks new refresh operations immediately", async () => {
  const backendLogoutAll = deferred();
  let refreshCalls = 0;
  let logoutAllCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    login: async () => token("active-token"),
    refresh: async () => {
      refreshCalls += 1;
      return token("unexpected-refresh");
    },
    logoutAll: async () => {
      logoutAllCalls += 1;
      return backendLogoutAll.promise;
    },
  }));
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });

  const logoutAllOperation = session.logoutAll();
  await assert.rejects(session.refresh(), AuthSessionUnavailableError);
  assert.equal(refreshCalls, 0);
  assert.equal(session.getAccessToken(), undefined);

  await Promise.resolve();
  await Promise.resolve();
  assert.equal(logoutAllCalls, 1);
  backendLogoutAll.resolve();
  assert.equal((await logoutAllOperation).serverRevocationSucceeded, true);
});

test("login cannot start while session termination is active", async () => {
  const backendLogout = deferred();
  let loginCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    login: async () => {
      loginCalls += 1;
      return token(`login-${loginCalls}`);
    },
    logout: async () => backendLogout.promise,
  }));
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });
  assert.equal(loginCalls, 1);

  const logoutOperation = session.logout();
  await assert.rejects(
    session.login({ email: "other@example.com", password: "secret" }),
    AuthSessionUnavailableError,
  );
  assert.equal(loginCalls, 1);

  backendLogout.resolve();
  await logoutOperation;
  assert.equal(session.getSnapshot().status, "unauthenticated");
});

test("duplicate logout calls share one termination operation", async () => {
  const backendLogout = deferred();
  let logoutCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    login: async () => token("active-token"),
    logout: async () => {
      logoutCalls += 1;
      return backendLogout.promise;
    },
  }));
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });

  const first = session.logout();
  const second = session.logout();
  assert.equal(first, second);

  await Promise.resolve();
  await Promise.resolve();
  assert.equal(logoutCalls, 1);
  backendLogout.resolve();

  const [firstResult, secondResult] = await Promise.all([first, second]);
  assert.equal(firstResult.serverRevocationSucceeded, true);
  assert.equal(secondResult.serverRevocationSucceeded, true);
});

test("conflicting logout-all does not bypass an active logout termination", async () => {
  const backendLogout = deferred();
  let logoutCalls = 0;
  let logoutAllCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    login: async () => token("active-token"),
    logout: async () => {
      logoutCalls += 1;
      return backendLogout.promise;
    },
    logoutAll: async () => {
      logoutAllCalls += 1;
    },
  }));
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });

  const logoutOperation = session.logout();
  const conflict = await session.logoutAll();
  assert.equal(conflict.serverRevocationSucceeded, false);
  assert.ok(conflict.error instanceof AuthSessionUnavailableError);
  assert.equal(logoutAllCalls, 0);

  await Promise.resolve();
  await Promise.resolve();
  assert.equal(logoutCalls, 1);
  backendLogout.resolve();
  await logoutOperation;
});

test("logout waits for a login that started before termination before clearing the cookie session", async () => {
  const login = deferred();
  const backendLogout = deferred();
  let logoutCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    login: async () => login.promise,
    logout: async () => {
      logoutCalls += 1;
      return backendLogout.promise;
    },
  }));
  session.clearSession();

  const loginOperation = session.login({ email: "admin@example.com", password: "secret" });
  const logoutOperation = session.logout();
  await Promise.resolve();
  assert.equal(logoutCalls, 0);

  login.resolve(token("login-completed-during-termination"));
  await assert.rejects(loginOperation, AuthSessionUnavailableError);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(logoutCalls, 1);
  assert.equal(session.getAccessToken(), undefined);

  backendLogout.resolve();
  assert.equal((await logoutOperation).serverRevocationSucceeded, true);
  assert.equal(session.getSnapshot().status, "unauthenticated");
});

test("duplicate logout-all calls share one explicit logout-all termination", async () => {
  const backendLogoutAll = deferred();
  let logoutAllCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    login: async () => token("active-token"),
    logoutAll: async () => {
      logoutAllCalls += 1;
      return backendLogoutAll.promise;
    },
  }));
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });

  const first = session.logoutAll();
  const second = session.logoutAll();
  assert.equal(first, second);

  await Promise.resolve();
  await Promise.resolve();
  assert.equal(logoutAllCalls, 1);
  backendLogoutAll.resolve();

  const [firstResult, secondResult] = await Promise.all([first, second]);
  assert.equal(firstResult.serverRevocationSucceeded, true);
  assert.equal(secondResult.serverRevocationSucceeded, true);
});

test("conflicting logout does not bypass an active logout-all termination", async () => {
  const backendLogoutAll = deferred();
  let logoutCalls = 0;
  let logoutAllCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    login: async () => token("active-token"),
    logout: async () => {
      logoutCalls += 1;
    },
    logoutAll: async () => {
      logoutAllCalls += 1;
      return backendLogoutAll.promise;
    },
  }));
  session.clearSession();
  await session.login({ email: "admin@example.com", password: "secret" });

  const logoutAllOperation = session.logoutAll();
  const conflict = await session.logout();
  assert.equal(conflict.serverRevocationSucceeded, false);
  assert.ok(conflict.error instanceof AuthSessionUnavailableError);
  assert.equal(logoutCalls, 0);

  await Promise.resolve();
  await Promise.resolve();
  assert.equal(logoutAllCalls, 1);
  backendLogoutAll.resolve();
  await logoutAllOperation;
});

test("bootstrap cannot initiate refresh after termination begins", async () => {
  const backendLogout = deferred();
  let refreshCalls = 0;
  const session = createAuthSessionController(createAuthApi({
    refresh: async () => {
      refreshCalls += 1;
      return token("unexpected-refresh");
    },
    logout: async () => backendLogout.promise,
  }));

  const logoutOperation = session.logout();
  await session.bootstrap();
  assert.equal(refreshCalls, 0);

  backendLogout.resolve();
  await logoutOperation;
  assert.equal(session.getSnapshot().status, "unauthenticated");
});
