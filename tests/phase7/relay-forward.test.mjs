import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { forwardAuthRelayRequest } = require("../../.phase1-test-dist/lib/auth/relay/relay-forward.js");
const { createBackendApiConfig } = require("../../.phase1-test-dist/lib/api/config/backend-api-config.js");

const config = createBackendApiConfig("http://backend.test:3500/api");

function jsonResponse(status, body, setCookie) {
  const headers = new Headers({ "content-type": "application/json" });
  if (setCookie) {
    headers.append("set-cookie", setCookie);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function noContentResponse(setCookie) {
  const headers = new Headers();
  if (setCookie) {
    headers.append("set-cookie", setCookie);
  }
  return new Response(null, { status: 204, headers });
}

function recorder(response) {
  const calls = [];
  return {
    calls,
    fetchImpl: async (url, init) => {
      calls.push({
        url,
        method: init.method,
        headers: Object.fromEntries(init.headers.entries()),
        body: init.body,
        redirect: init.redirect,
      });
      return typeof response === "function" ? response() : response;
    },
  };
}

const baseRequest = {
  secure: false,
  readBody: async () => "{}",
};

test("login forwards the JSON body to the exact backend endpoint and stores the cookie", async () => {
  const { calls, fetchImpl } = recorder(
    jsonResponse(200, { accessToken: "a" }, "e_menu_refresh_token=tok1; Max-Age=600; HttpOnly"),
  );

  const response = await forwardAuthRelayRequest(
    "login",
    { ...baseRequest, readBody: async () => JSON.stringify({ email: "a@b.c", password: "x" }) },
    { config, fetchImpl },
  );

  assert.equal(calls[0].url, "http://backend.test:3500/api/admin/auth/login");
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].redirect, "manual");
  assert.equal(calls[0].body, JSON.stringify({ email: "a@b.c", password: "x" }));
  assert.equal(response.status, 200);

  const setCookie = response.headers.getSetCookie().join("|");
  assert.ok(setCookie.includes("nash_admin_refresh=tok1"));
  assert.equal(response.headers.get("cache-control"), "no-store");
  // The backend's own cookie header is never passed through to the browser.
  assert.equal(setCookie.includes("e_menu_refresh_token"), false);
});

test("refresh replays the stored token as the backend cookie and stores the rotated one", async () => {
  const { calls, fetchImpl } = recorder(
    jsonResponse(200, { accessToken: "b" }, "e_menu_refresh_token=rotated; Max-Age=600"),
  );

  const response = await forwardAuthRelayRequest(
    "refresh",
    { ...baseRequest, refreshCookie: "stored-token" },
    { config, fetchImpl },
  );

  assert.equal(calls[0].url, "http://backend.test:3500/api/admin/auth/refresh");
  assert.equal(calls[0].headers.cookie, "e_menu_refresh_token=stored-token");
  assert.ok(response.headers.getSetCookie().join("|").includes("nash_admin_refresh=rotated"));
});

test("refresh without a stored token answers 401 without contacting the backend", async () => {
  const { calls, fetchImpl } = recorder(jsonResponse(200, {}));

  const response = await forwardAuthRelayRequest("refresh", baseRequest, { config, fetchImpl });

  assert.equal(calls.length, 0);
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "REFRESH_TOKEN_INVALID_OR_EXPIRED");
  assert.ok(response.headers.getSetCookie().join("|").includes("Max-Age=0"));
});

test("a failed refresh clears the stored cookie so a dead session cannot linger", async () => {
  const { fetchImpl } = recorder(
    jsonResponse(401, { statusCode: 401, code: "REFRESH_TOKEN_INVALID_OR_EXPIRED", message: "no" }),
  );

  const response = await forwardAuthRelayRequest(
    "refresh",
    { ...baseRequest, refreshCookie: "stale" },
    { config, fetchImpl },
  );

  assert.equal(response.status, 401);
  assert.ok(response.headers.getSetCookie().join("|").includes("Max-Age=0"));
  // The coded error envelope is preserved so client mappers keep working.
  assert.equal((await response.json()).code, "REFRESH_TOKEN_INVALID_OR_EXPIRED");
});

test("logout clears the cookie and returns 204 with no body", async () => {
  const { calls, fetchImpl } = recorder(noContentResponse());

  const response = await forwardAuthRelayRequest(
    "logout",
    { ...baseRequest, refreshCookie: "tok" },
    { config, fetchImpl },
  );

  assert.equal(calls[0].url, "http://backend.test:3500/api/admin/auth/logout");
  assert.equal(response.status, 204);
  assert.equal(await response.text(), "");
  assert.ok(response.headers.getSetCookie().join("|").includes("Max-Age=0"));
});

test("logout-all requires a Bearer token and never reaches the backend without one", async () => {
  const { calls, fetchImpl } = recorder(noContentResponse());

  const rejected = await forwardAuthRelayRequest("logout-all", baseRequest, { config, fetchImpl });
  assert.equal(calls.length, 0);
  assert.equal(rejected.status, 401);
  assert.equal((await rejected.json()).code, "AUTHENTICATION_REQUIRED");

  const accepted = await forwardAuthRelayRequest(
    "logout-all",
    { ...baseRequest, authorization: "Bearer abc.def", refreshCookie: "tok" },
    { config, fetchImpl },
  );
  assert.equal(accepted.status, 204);
  assert.equal(calls[0].headers.authorization, "Bearer abc.def");
});

test("a malformed Authorization header is rejected rather than forwarded", async () => {
  const { calls, fetchImpl } = recorder(noContentResponse());

  for (const header of ["abc.def", "Basic abc", "Bearer", "Bearer with space", ""]) {
    const response = await forwardAuthRelayRequest(
      "logout-all",
      { ...baseRequest, authorization: header },
      { config, fetchImpl },
    );
    assert.equal(response.status, 401, header);
  }
  assert.equal(calls.length, 0);
});

test("password change clears the cookie because the backend revokes every session", async () => {
  const { calls, fetchImpl } = recorder(noContentResponse());

  const response = await forwardAuthRelayRequest(
    "password-change",
    {
      ...baseRequest,
      authorization: "Bearer abc",
      refreshCookie: "tok",
      readBody: async () => JSON.stringify({ verificationToken: "v", newPassword: "p" }),
    },
    { config, fetchImpl },
  );

  assert.equal(calls[0].url, "http://backend.test:3500/api/admin/auth/password/change");
  assert.equal(response.status, 204);
  assert.ok(response.headers.getSetCookie().join("|").includes("Max-Age=0"));
});

test("an oversized or malformed JSON body is rejected before any backend call", async () => {
  const { calls, fetchImpl } = recorder(jsonResponse(200, {}));

  const tooLarge = await forwardAuthRelayRequest(
    "login",
    { ...baseRequest, readBody: async () => "x".repeat(5000) },
    { config, fetchImpl },
  );
  assert.equal(tooLarge.status, 400);

  const notJson = await forwardAuthRelayRequest(
    "login",
    { ...baseRequest, readBody: async () => "not json" },
    { config, fetchImpl },
  );
  assert.equal(notJson.status, 400);

  const notObject = await forwardAuthRelayRequest(
    "login",
    { ...baseRequest, readBody: async () => "[1,2,3]" },
    { config, fetchImpl },
  );
  assert.equal(notObject.status, 400);

  assert.equal(calls.length, 0);
});

test("an unreachable backend surfaces as 502 without clearing a valid session", async () => {
  const response = await forwardAuthRelayRequest(
    "refresh",
    { ...baseRequest, refreshCookie: "tok" },
    {
      config,
      fetchImpl: async () => {
        throw new Error("connect ECONNREFUSED");
      },
    },
  );

  assert.equal(response.status, 502);
  assert.equal(response.headers.getSetCookie().length, 0);
});

test("only the allowlisted headers are forwarded upstream", async () => {
  const { calls, fetchImpl } = recorder(jsonResponse(200, { accessToken: "a" }));

  await forwardAuthRelayRequest(
    "login",
    { ...baseRequest, readBody: async () => "{}" },
    { config, fetchImpl },
  );

  assert.deepEqual(
    Object.keys(calls[0].headers).sort(),
    ["accept", "content-type"],
  );
});

test("a successful response with no rotated cookie leaves the stored cookie untouched", async () => {
  const { fetchImpl } = recorder(jsonResponse(200, { accessToken: "a" }));

  const response = await forwardAuthRelayRequest(
    "refresh",
    { ...baseRequest, refreshCookie: "tok" },
    { config, fetchImpl },
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.getSetCookie().length, 0);
});

test("a non-JSON backend response becomes a safe 502 rather than leaking markup", async () => {
  const { fetchImpl } = recorder(
    new Response("<html>gateway error</html>", {
      status: 200,
      headers: { "content-type": "text/html" },
    }),
  );

  const response = await forwardAuthRelayRequest(
    "refresh",
    { ...baseRequest, refreshCookie: "tok" },
    { config, fetchImpl },
  );

  assert.equal(response.status, 502);
  const body = await response.text();
  assert.equal(body.includes("<html>"), false);
});
