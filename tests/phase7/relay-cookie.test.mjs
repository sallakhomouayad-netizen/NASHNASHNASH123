import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  BACKEND_REFRESH_COOKIE_NAME,
  RELAY_REFRESH_COOKIE_NAME,
  RELAY_REFRESH_COOKIE_PATH,
  readBackendRefreshCookie,
  serializeClearedRelayRefreshCookie,
  serializeRelayRefreshCookie,
} = require("../../.phase1-test-dist/lib/auth/relay/relay-cookie.js");

const NOW = Date.parse("2026-08-25T00:00:00.000Z");

test("the relay cookie is named distinctly from the backend cookie", () => {
  assert.equal(BACKEND_REFRESH_COOKIE_NAME, "e_menu_refresh_token");
  assert.equal(RELAY_REFRESH_COOKIE_NAME, "nash_admin_refresh");
  assert.notEqual(BACKEND_REFRESH_COOKIE_NAME, RELAY_REFRESH_COOKIE_NAME);
});

test("the backend refresh token is extracted from a realistic Set-Cookie line", () => {
  const snapshot = readBackendRefreshCookie(
    [
      "other_cookie=ignored; Path=/",
      "e_menu_refresh_token=abc123DEF; Path=/api/admin/auth; Expires=Wed, 23 Sep 2026 21:35:11 GMT; HttpOnly; Secure; SameSite=Lax",
    ],
    NOW,
  );

  assert.equal(snapshot.value, "abc123DEF");
  assert.ok(snapshot.maxAgeSeconds > 0);
});

test("Max-Age wins over Expires, per RFC 6265", () => {
  const snapshot = readBackendRefreshCookie(
    ["e_menu_refresh_token=tok; Expires=Wed, 23 Sep 2026 21:35:11 GMT; Max-Age=600"],
    NOW,
  );
  assert.equal(snapshot.maxAgeSeconds, 600);
});

test("an empty backend cookie value is treated as absent, not as a usable token", () => {
  assert.equal(
    readBackendRefreshCookie(["e_menu_refresh_token=; Path=/; Max-Age=0"], NOW),
    undefined,
  );
});

test("a value containing cookie delimiters is rejected rather than forwarded", () => {
  for (const bad of [
    "e_menu_refresh_token=has space; Path=/",
    'e_menu_refresh_token=has"quote; Path=/',
    "e_menu_refresh_token=has,comma; Path=/",
    "e_menu_refresh_token=has\\backslash; Path=/",
  ]) {
    assert.equal(readBackendRefreshCookie([bad], NOW), undefined, bad);
  }
});

test("a missing refresh cookie yields undefined", () => {
  assert.equal(readBackendRefreshCookie([], NOW), undefined);
  assert.equal(readBackendRefreshCookie(["unrelated=1; Path=/"], NOW), undefined);
});

test("an already-expired Expires clamps to a zero lifetime instead of going negative", () => {
  const snapshot = readBackendRefreshCookie(
    ["e_menu_refresh_token=tok; Expires=Mon, 01 Jan 2020 00:00:00 GMT"],
    NOW,
  );
  assert.equal(snapshot.maxAgeSeconds, 0);
});

test("the relay cookie is HttpOnly, SameSite=Lax, and scoped to the relay path", () => {
  const header = serializeRelayRefreshCookie(
    { value: "tok", maxAgeSeconds: 900 },
    { secure: false },
  );

  assert.match(header, /^nash_admin_refresh=tok;/u);
  assert.ok(header.includes(`Path=${RELAY_REFRESH_COOKIE_PATH}`));
  assert.ok(header.includes("HttpOnly"));
  assert.ok(header.includes("SameSite=Lax"));
  assert.ok(header.includes("Max-Age=900"));
  // Over plain HTTP the Secure attribute would make the browser drop the cookie.
  assert.equal(header.includes("Secure"), false);
});

test("Secure is added when the browser reached the relay over HTTPS", () => {
  const header = serializeRelayRefreshCookie({ value: "tok" }, { secure: true });
  assert.ok(header.includes("Secure"));
  assert.equal(header.includes("Max-Age"), false);
});

test("serializing refuses a value that is not a valid cookie octet string", () => {
  assert.throws(
    () => serializeRelayRefreshCookie({ value: "bad;value" }, { secure: false }),
    TypeError,
  );
});

test("clearing produces an immediately-expired cookie on the same path", () => {
  const header = serializeClearedRelayRefreshCookie({ secure: false });
  assert.ok(header.startsWith("nash_admin_refresh=;"));
  assert.ok(header.includes(`Path=${RELAY_REFRESH_COOKIE_PATH}`));
  assert.ok(header.includes("Max-Age=0"));
  assert.ok(header.includes("HttpOnly"));
});
