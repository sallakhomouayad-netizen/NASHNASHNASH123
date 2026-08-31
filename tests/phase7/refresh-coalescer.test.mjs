import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  coalesceRefresh,
  inFlightRefreshCount,
  resetRefreshCoalescer,
} = require("../../.phase1-test-dist/lib/auth/relay/refresh-coalescer.js");
const { forwardAuthRelayRequest } = require("../../.phase1-test-dist/lib/auth/relay/relay-forward.js");
const { createBackendApiConfig } = require("../../.phase1-test-dist/lib/api/config/backend-api-config.js");

const config = createBackendApiConfig("http://backend.test:3500/api");
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

test("concurrent refreshes of the same token share one upstream rotation", async () => {
  resetRefreshCoalescer();
  let performs = 0;
  const gate = deferred();

  const perform = async () => {
    performs += 1;
    await gate.promise;
    return { status: 200, body: '{"accessToken":"a"}', setCookie: undefined, isJson: true };
  };

  const first = coalesceRefresh("token-1", perform);
  const second = coalesceRefresh("token-1", perform);
  const third = coalesceRefresh("token-1", perform);

  gate.resolve();
  const results = await Promise.all([first, second, third]);

  assert.equal(performs, 1);
  assert.equal(results[0].body, '{"accessToken":"a"}');
  assert.deepEqual(results[1], results[0]);
  assert.deepEqual(results[2], results[0]);
});

test("different tokens are never coalesced together", async () => {
  resetRefreshCoalescer();
  let performs = 0;
  const perform = async () => {
    performs += 1;
    return { status: 200, body: "{}", setCookie: undefined, isJson: true };
  };

  await Promise.all([
    coalesceRefresh("token-a", perform),
    coalesceRefresh("token-b", perform),
  ]);

  assert.equal(performs, 2);
});

test("a settled refresh is not reused by a later caller", async () => {
  resetRefreshCoalescer();
  let performs = 0;
  const perform = async () => {
    performs += 1;
    return { status: 200, body: "{}", setCookie: undefined, isJson: true };
  };

  await coalesceRefresh("token-1", perform);
  assert.equal(inFlightRefreshCount(), 0);

  await coalesceRefresh("token-1", perform);
  assert.equal(performs, 2);
});

test("a rejected refresh clears its entry so a retry is possible", async () => {
  resetRefreshCoalescer();
  let performs = 0;
  const perform = async () => {
    performs += 1;
    throw new Error("network down");
  };

  await assert.rejects(() => coalesceRefresh("token-1", perform));
  assert.equal(inFlightRefreshCount(), 0);

  await assert.rejects(() => coalesceRefresh("token-1", perform));
  assert.equal(performs, 2);
});

test("two racing relay refreshes produce one backend call and identical cookies", async () => {
  resetRefreshCoalescer();
  let upstreamCalls = 0;
  const gate = deferred();

  const fetchImpl = async () => {
    upstreamCalls += 1;
    await gate.promise;
    const headers = new Headers({ "content-type": "application/json" });
    headers.append("set-cookie", "e_menu_refresh_token=rotated; Max-Age=600; HttpOnly");
    return new Response(JSON.stringify({ accessToken: "shared" }), { status: 200, headers });
  };

  const request = {
    secure: false,
    refreshCookie: "same-token",
    readBody: async () => "{}",
  };

  const both = Promise.all([
    forwardAuthRelayRequest("refresh", request, { config, fetchImpl }),
    forwardAuthRelayRequest("refresh", request, { config, fetchImpl }),
  ]);

  gate.resolve();
  const [a, b] = await both;

  // Without coalescing the second call would rotate a retired token and 401.
  assert.equal(upstreamCalls, 1);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);

  const [bodyA, bodyB] = await Promise.all([a.json(), b.json()]);
  assert.deepEqual(bodyA, { accessToken: "shared" });
  assert.deepEqual(bodyB, { accessToken: "shared" });

  // Both responses carry the same rotated cookie, so neither tab is left stale.
  assert.ok(a.headers.getSetCookie().join("|").includes("nash_admin_refresh=rotated"));
  assert.ok(b.headers.getSetCookie().join("|").includes("nash_admin_refresh=rotated"));
});

test("a shared failure is delivered to every waiting caller", async () => {
  resetRefreshCoalescer();
  let upstreamCalls = 0;
  const gate = deferred();

  const fetchImpl = async () => {
    upstreamCalls += 1;
    await gate.promise;
    return new Response(
      JSON.stringify({ statusCode: 401, code: "REFRESH_TOKEN_INVALID_OR_EXPIRED", message: "no" }),
      { status: 401, headers: { "content-type": "application/json" } },
    );
  };

  const request = { secure: false, refreshCookie: "dead", readBody: async () => "{}" };
  const both = Promise.all([
    forwardAuthRelayRequest("refresh", request, { config, fetchImpl }),
    forwardAuthRelayRequest("refresh", request, { config, fetchImpl }),
  ]);
  gate.resolve();
  const [a, b] = await both;

  assert.equal(upstreamCalls, 1);
  assert.equal(a.status, 401);
  assert.equal(b.status, 401);
  // Both clear the stored cookie rather than leaving a dead session behind.
  assert.ok(a.headers.getSetCookie().join("|").includes("Max-Age=0"));
  assert.ok(b.headers.getSetCookie().join("|").includes("Max-Age=0"));
});

test("login and logout are never coalesced, only refresh", async () => {
  resetRefreshCoalescer();
  let upstreamCalls = 0;
  const fetchImpl = async () => {
    upstreamCalls += 1;
    return new Response(null, { status: 204 });
  };

  const request = { secure: false, refreshCookie: "same", readBody: async () => "{}" };
  await Promise.all([
    forwardAuthRelayRequest("logout", request, { config, fetchImpl }),
    forwardAuthRelayRequest("logout", request, { config, fetchImpl }),
  ]);

  assert.equal(upstreamCalls, 2);
});
