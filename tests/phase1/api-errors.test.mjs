import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const errors = require("../../.phase1-test-dist/lib/api/errors/api-error.js");
const conflicts = require("../../.phase1-test-dist/lib/api/errors/backend-conflict.js");

test("structured backend error keeps stable code", () => {
  const result = errors.normalizeApiError(404, {
    statusCode: 404,
    code: "PRODUCT_NOT_FOUND",
    message: "Not found",
  });
  assert.equal(result.status, 404);
  assert.equal(result.code, "PRODUCT_NOT_FOUND");
  assert.equal(result.message, "Not found");
});

test("validation errors normalize only valid field entries", () => {
  const result = errors.normalizeApiError(400, {
    statusCode: 400,
    code: "VALIDATION_FAILED",
    message: "Validation failed",
    errors: [
      { field: "ingredientIds", code: "INVALID_VALUE", message: "Invalid" },
      { field: "", code: "INVALID_VALUE", message: "Ignored" },
      null,
    ],
  });
  assert.deepEqual(result.fieldErrors, [
    { field: "ingredientIds", code: "INVALID_VALUE", message: "Invalid" },
  ]);
});

test("missing code remains optional and status is still available", () => {
  const result = errors.normalizeApiError(409, { statusCode: 409, message: "Conflict" });
  assert.equal(result.status, 409);
  assert.ok(!("code" in result));
});

test("malformed payload produces a safe fallback", () => {
  const result = errors.normalizeApiError(500, "<html>raw failure</html>");
  assert.equal(result.message, "The API request failed.");
  assert.deepEqual(result.fieldErrors, []);
});

test("network and protocol failures do not expose raw payloads", () => {
  const cause = new Error("socket detail");
  assert.equal(errors.normalizeNetworkError(cause).message, "The API could not be reached.");
  assert.equal(errors.normalizeProtocolError(502, cause).message, "The API returned an unexpected response.");
});

test("backend-only Arabic uniqueness codes map to one safe English message", () => {
  for (const code of [
    "CATEGORY_ARABIC_NAME_ALREADY_EXISTS",
    "INGREDIENT_ARABIC_NAME_ALREADY_EXISTS",
    "PRODUCT_ARABIC_NAME_ALREADY_EXISTS",
  ]) {
    const message = conflicts.mapBackendOnlyNameConflict(code);
    assert.equal(message, conflicts.BACKEND_ONLY_NAME_CONFLICT_MESSAGE);
    assert.ok(!message.includes("nameAr"));
    assert.ok(!message.includes("Abd AL Rahman"));
    assert.ok(!/Arabic/iu.test(message));
  }
  assert.equal(conflicts.mapBackendOnlyNameConflict("PRODUCT_NOT_FOUND"), undefined);
});
