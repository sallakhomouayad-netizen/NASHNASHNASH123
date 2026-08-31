import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const state = require("../../.phase1-test-dist/features/categories/model/category-list-state.js");

function params(value) {
  return new URLSearchParams(value);
}

test("Category list state parses valid server pagination and trimmed search", () => {
  assert.deepEqual(state.parseCategoryListState(params("page=3&pageSize=50&search=%20cakes%20")), {
    page: 3,
    pageSize: 50,
    search: "cakes",
  });
});

test("invalid page and pageSize safely fall back", () => {
  assert.deepEqual(state.parseCategoryListState(params("page=-2&pageSize=500")), {
    page: 1,
    pageSize: 20,
  });
  assert.deepEqual(state.parseCategoryListState(params("page=abc&pageSize=abc")), {
    page: 1,
    pageSize: 20,
  });
});

test("blank search is omitted and long search is bounded to 150 characters", () => {
  assert.equal(state.normalizeCategorySearch("   "), undefined);
  assert.equal(state.normalizeCategorySearch("a".repeat(180)).length, 150);
});

test("search changes reset page to one and preserve page size", () => {
  assert.deepEqual(state.withCategorySearch({ page: 8, pageSize: 50 }, " cake "), {
    page: 1,
    pageSize: 50,
    search: "cake",
  });
});

test("page size changes reset page to one and unsupported size falls back", () => {
  assert.deepEqual(state.withCategoryPageSize({ page: 4, pageSize: 20, search: "cake" }, 10), {
    page: 1,
    pageSize: 10,
    search: "cake",
  });
  assert.equal(state.withCategoryPageSize({ page: 4, pageSize: 20 }, 500).pageSize, 20);
});

test("serialized list state omits default values and blank search", () => {
  assert.equal(state.buildCategoryListSearchParams({ page: 1, pageSize: 20 }).toString(), "");
  assert.equal(
    state.buildCategoryListSearchParams({ page: 2, pageSize: 50, search: " cake " }).toString(),
    "page=2&pageSize=50&search=cake",
  );
});

test("page navigation rejects invalid page values", () => {
  assert.equal(state.withCategoryPage({ page: 3, pageSize: 20 }, 0).page, 1);
  assert.equal(state.withCategoryPage({ page: 3, pageSize: 20 }, 4).page, 4);
});
