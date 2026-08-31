import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  buildCatalogueGuidance,
  formatCount,
  formatMetric,
  metricValue,
} = require("../../.phase1-test-dist/features/dashboard/model/dashboard-summary.js");
const {
  createDashboardApi,
} = require("../../.phase1-test-dist/features/dashboard/api/dashboard-api.js");
const {
  mapOtpVerificationError,
  mapPasswordChangeError,
  mapPasswordRequestError,
  NEW_PASSWORD_MAX_LENGTH,
  NEW_PASSWORD_MIN_LENGTH,
  validateNewPassword,
  validateOtpCode,
} = require("../../.phase1-test-dist/features/security/model/password-rules.js");
const {
  createPasswordApi,
} = require("../../.phase1-test-dist/features/security/api/password-api.js");
const { ApiRequestError } = require("../../.phase1-test-dist/lib/api/errors/api-error.js");

const ok = (value) => ({ status: "ok", value });
const failed = (message) => ({ status: "error", message });

// ------------------------------------------------------------- dashboard ----

test("metric values are read only from successfully loaded totals", () => {
  assert.equal(metricValue(ok(12)), 12);
  assert.equal(metricValue(failed("nope")), undefined);
  assert.equal(metricValue({ status: "loading" }), undefined);
});

test("metric display never invents a number for a missing total", () => {
  assert.equal(formatMetric(ok(1234)), "1,234");
  assert.equal(formatMetric({ status: "loading" }), "—");
  assert.equal(formatMetric(failed("nope")), "—");
});

test("guidance uses only real values and pluralizes correctly", () => {
  const guidance = buildCatalogueGuidance({
    products: ok(48),
    categories: ok(6),
    ingredients: ok(12),
  });

  assert.match(guidance, /48 products/u);
  assert.match(guidance, /6 categories/u);
  assert.match(guidance, /12 ingredients/u);

  const singular = buildCatalogueGuidance({
    products: ok(1),
    categories: ok(1),
    ingredients: ok(1),
  });
  assert.match(singular, /1 product\b/u);
  assert.match(singular, /1 category\b/u);
});

test("an empty catalogue produces onboarding guidance rather than a bare zero", () => {
  const guidance = buildCatalogueGuidance({
    products: ok(0),
    categories: ok(0),
    ingredients: ok(0),
  });
  assert.match(guidance, /catalogue is empty/iu);
  assert.match(guidance, /creating a category/iu);
});

test("guidance omits a sentence entirely when its total failed to load", () => {
  const guidance = buildCatalogueGuidance({
    products: ok(5),
    categories: failed("x"),
    ingredients: failed("x"),
  });

  assert.match(guidance, /5 products/u);
  // Nothing is guessed or filled in for the totals that failed.
  assert.equal(/categor/iu.test(guidance), false);
  assert.equal(/ingredient/iu.test(guidance), false);
});

test("guidance degrades to an explicit unavailable message when products fail", () => {
  const guidance = buildCatalogueGuidance({
    products: failed("x"),
    categories: ok(3),
    ingredients: ok(3),
  });
  assert.match(guidance, /unavailable/iu);
  assert.equal(/\d/u.test(guidance), false);
});

test("counts are formatted with grouping and correct pluralization", () => {
  assert.equal(formatCount(1, "product", "products"), "1 product");
  assert.equal(formatCount(0, "product", "products"), "0 products");
  assert.equal(formatCount(2500, "product", "products"), "2,500 products");
});

test("totals are read with pageSize=1 and one failure cannot blank the others", async () => {
  const calls = [];
  const transport = {
    request: async (options) => {
      calls.push(options);
      if (options.path === "admin/ingredients") {
        throw new ApiRequestError({
          kind: "api",
          status: 500,
          message: "boom",
          fieldErrors: [],
        });
      }
      return { items: [], meta: { page: 1, pageSize: 1, totalItems: 7, totalPages: 7 } };
    },
  };

  const api = createDashboardApi(transport, { request: async () => ({ status: "ok" }) });
  const totals = await api.loadCatalogueTotals();

  assert.deepEqual(totals.products, { status: "ok", value: 7 });
  assert.deepEqual(totals.categories, { status: "ok", value: 7 });
  assert.equal(totals.ingredients.status, "error");

  // No dataset download: every count request asks for a single row.
  assert.ok(calls.every((c) => c.query.pageSize === 1));
  assert.deepEqual(
    calls.map((c) => c.path).sort(),
    ["admin/categories", "admin/ingredients", "admin/products"],
  );
});

test("health reports connected only when the backend says ok", async () => {
  const api = (payload) =>
    createDashboardApi(
      { request: async () => ({}) },
      { request: async () => payload },
    );

  assert.equal((await api({ status: "ok" }).checkHealth()).status, "ok");
  assert.equal((await api({ status: "degraded" }).checkHealth()).status, "unreachable");
});

test("an unreachable health endpoint is reported, never thrown at the dashboard", async () => {
  const api = createDashboardApi(
    { request: async () => ({}) },
    {
      request: async () => {
        throw new Error("network down");
      },
    },
  );

  const health = await api.checkHealth();
  assert.equal(health.status, "unreachable");
  assert.match(health.detail, /did not respond/iu);
});

// -------------------------------------------------------------- password ----

test("the new password rules match the contract's 12..128 length", () => {
  assert.equal(NEW_PASSWORD_MIN_LENGTH, 12);
  assert.equal(NEW_PASSWORD_MAX_LENGTH, 128);

  assert.match(validateNewPassword("short", "short"), /at least 12/u);
  assert.match(validateNewPassword("x".repeat(129), "x".repeat(129)), /128 characters or fewer/u);
  assert.match(validateNewPassword("a-long-password", "different"), /do not match/iu);
  assert.equal(validateNewPassword("a-long-password", "a-long-password"), undefined);
});

test("an empty or oversized OTP is rejected before a request is made", () => {
  assert.match(validateOtpCode("   "), /enter the verification code/iu);
  assert.match(validateOtpCode("1".repeat(20)), /not valid/iu);
  assert.equal(validateOtpCode(" 123456 "), undefined);
});

function apiError(details) {
  return new ApiRequestError({
    kind: "api",
    status: 400,
    message: "x",
    fieldErrors: [],
    ...details,
  });
}

test("a 401 during OTP verification is not reported as a definite wrong code", () => {
  // The contract's 401 covers both a bad OTP and a bad access token.
  const message = mapOtpVerificationError(apiError({ status: 401 }));
  assert.match(message, /may be incorrect or expired/iu);
  assert.match(message, /session may have ended/iu);
});

test("an explicitly coded bad OTP is reported precisely", () => {
  assert.match(
    mapOtpVerificationError(apiError({ status: 401, code: "PASSWORD_OTP_INVALID_OR_EXPIRED" })),
    /incorrect or has expired/iu,
  );
});

test("rate limiting is surfaced calmly rather than as a hard failure", () => {
  assert.match(
    mapPasswordRequestError(apiError({ status: 429, code: "RATE_LIMIT_EXCEEDED" })),
    /wait a few minutes/iu,
  );
  assert.match(
    mapOtpVerificationError(apiError({ status: 429, code: "RATE_LIMIT_EXCEEDED" })),
    /wait a few minutes/iu,
  );
});

test("a spent verification token tells the user to restart the flow", () => {
  for (const code of [
    "PASSWORD_CHANGE_TOKEN_INVALID_OR_EXPIRED",
    "PASSWORD_CHANGE_TOKEN_INVALID",
    "PASSWORD_VERIFICATION_EXPIRED_OR_USED",
  ]) {
    assert.match(mapPasswordChangeError(apiError({ code })), /start the password change again/iu, code);
  }
});

test("the OTP request and verify steps use the exact contract endpoints", async () => {
  const calls = [];
  const api = createPasswordApi({
    request: async (options) => {
      calls.push(options);
      return options.path.endsWith("verify")
        ? { verificationToken: "vtok", expiresIn: 600 }
        : undefined;
    },
  });

  await api.requestPasswordChange();
  const verification = await api.verifyPasswordChange("123456");

  assert.equal(calls[0].path, "admin/auth/password/change-request");
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].responseType, "none");

  assert.equal(calls[1].path, "admin/auth/password/verify");
  assert.deepEqual(calls[1].body, { code: "123456" });
  assert.equal(verification.verificationToken, "vtok");
});

test("a malformed verification response is a protocol error, not a silent success", async () => {
  const api = createPasswordApi({ request: async () => ({ expiresIn: 600 }) });

  await assert.rejects(
    () => api.verifyPasswordChange("123456"),
    (error) => error instanceof ApiRequestError && error.details.kind === "protocol",
  );
});
