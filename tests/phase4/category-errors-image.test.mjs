import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ApiRequestError } = require("../../.phase1-test-dist/lib/api/errors/api-error.js");
const errors = require("../../.phase1-test-dist/features/categories/model/category-errors.js");
const image = require("../../.phase1-test-dist/features/categories/model/category-image.js");

function apiError(status, code, fieldErrors = []) {
  return new ApiRequestError({
    kind: "api",
    status,
    ...(code ? { code } : {}),
    message: "backend detail",
    fieldErrors,
  });
}

test("English Category name conflict maps to the visible name field", () => {
  assert.deepEqual(errors.mapCategorySaveError(apiError(409, "CATEGORY_NAME_ALREADY_EXISTS")), {
    fields: { name: "A category with this name already exists." },
  });
});

test("Category order conflict maps to the Order field", () => {
  assert.deepEqual(errors.mapCategorySaveError(apiError(409, "CATEGORY_SORT_ALREADY_EXISTS")), {
    fields: { sortAt: "This order value is already used by another category." },
  });
});

test("backend-only Arabic conflict never exposes an Arabic field or generated value", () => {
  const result = errors.mapCategorySaveError(apiError(409, "CATEGORY_ARABIC_NAME_ALREADY_EXISTS"));
  assert.deepEqual(result.fields, {});
  assert.ok(result.form);
  assert.equal(/nameAr|Arabic|Abd AL Rahman/u.test(result.form), false);
});

test("backend validation errors map visible fields and hide bilingual-only fields", () => {
  const result = errors.mapCategorySaveError(apiError(400, "VALIDATION_FAILED", [
    { field: "name", code: "REQUIRED" },
    { field: "sortAt", code: "INVALID_VALUE" },
    { field: "descriptionAr", code: "INVALID_STRING" },
  ]));
  assert.equal(result.fields.name, "Category Name is required.");
  assert.equal(result.fields.sortAt, "Enter a valid order.");
  assert.ok(result.form);
  assert.equal(result.fields.descriptionAr, undefined);
});

test("restrictive delete 409 maps to a safe in-use explanation", () => {
  assert.equal(
    errors.mapCategoryDeleteError(apiError(409, "CATEGORY_HAS_PRODUCTS")),
    "This category cannot be deleted because it is currently in use.",
  );
});

test("network failures map to safe English copy without raw backend text", () => {
  const network = new ApiRequestError({
    kind: "network",
    status: 0,
    message: "raw network detail",
    fieldErrors: [],
  });
  assert.equal(
    errors.mapCategoryLoadError(network),
    "The API could not be reached. Check your connection and try again.",
  );
});

test("Category image UX allows JPEG PNG WEBP SVG below the strict size ceiling", () => {
  for (const type of ["image/jpeg", "image/png", "image/webp", "image/svg+xml"]) {
    assert.equal(image.validateCategoryImageCandidate({ type, size: image.CATEGORY_IMAGE_MAX_BYTES - 1 }), undefined);
  }
});

test("Category image UX rejects unsupported MIME types and files at or above 15 MB", () => {
  assert.match(image.validateCategoryImageCandidate({ type: "image/gif", size: 100 }), /JPEG, PNG, WEBP, or SVG/u);
  assert.match(
    image.validateCategoryImageCandidate({ type: "image/png", size: image.CATEGORY_IMAGE_MAX_BYTES }),
    /smaller than 15 MB/u,
  );
});

test("Category image chooser advertises SVG without relying on extension for validation", () => {
  assert.match(image.CATEGORY_IMAGE_ACCEPT, /image\/svg\+xml/u);
  assert.match(image.CATEGORY_IMAGE_ACCEPT, /\.svg/u);
  assert.equal(
    image.validateCategoryImageCandidate({ type: "image/svg+xml", size: 1024 }),
    undefined,
  );
  assert.match(
    image.validateCategoryImageCandidate({ type: "application/xml", size: 1024 }),
    /JPEG, PNG, WEBP, or SVG/u,
  );
});

test("Category SVG retains the existing strict size ceiling", () => {
  assert.match(
    image.validateCategoryImageCandidate({ type: "image/svg+xml", size: image.CATEGORY_IMAGE_MAX_BYTES }),
    /smaller than 15 MB/u,
  );
});
