import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ApiRequestError } = require("../../.phase1-test-dist/lib/api/errors/api-error.js");
const { getLoginErrorMessage } = require("../../.phase1-test-dist/features/auth/model/auth-errors.js");

function error(status, code, kind = "api", message = "RAW BACKEND DETAIL") {
  return new ApiRequestError({
    kind,
    status,
    ...(code ? { code } : {}),
    message,
    fieldErrors: [],
  });
}

test("invalid credential conditions map to a safe English message", () => {
  assert.equal(
    getLoginErrorMessage(error(401, "AUTH_INVALID_CREDENTIALS")),
    "Invalid email or password.",
  );
  assert.equal(getLoginErrorMessage(error(401)), "Invalid email or password.");
});

test("rate limit conditions use stable code or HTTP fallback", () => {
  const expected = "Too many sign-in attempts. Please try again later.";
  assert.equal(getLoginErrorMessage(error(429, "RATE_LIMIT_EXCEEDED")), expected);
  assert.equal(getLoginErrorMessage(error(429)), expected);
});

test("validation errors map to a safe form-level prompt", () => {
  assert.equal(
    getLoginErrorMessage(error(400, "VALIDATION_FAILED")),
    "Check your email and password and try again.",
  );
});

test("network, protocol, and server failures map to temporary unavailability", () => {
  const expected = "The authentication service is temporarily unavailable. Please try again.";
  assert.equal(getLoginErrorMessage(error(0, undefined, "network")), expected);
  assert.equal(getLoginErrorMessage(error(200, undefined, "protocol")), expected);
  assert.equal(getLoginErrorMessage(error(503)), expected);
});

test("unknown failures never leak raw backend or exception text", () => {
  assert.equal(
    getLoginErrorMessage(error(418, "UNKNOWN", "api", "sensitive internal detail")),
    "Sign in could not be completed. Please try again.",
  );
  assert.equal(
    getLoginErrorMessage(new Error("password=secret token=abc")),
    "Sign in could not be completed. Please try again.",
  );
});
