import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adapter = require("../../.phase1-test-dist/features/categories/model/category-response-adapter.js");

function validCategory(overrides = {}) {
  return {
    id: 3,
    name: "Cookies",
    nameAr: "internal-name",
    description: "Fresh cookies",
    descriptionAr: "internal-description",
    sortAt: 4.5,
    image: "https://api.example.test/uploads/cookies.webp",
    createdAt: "2026-08-20T10:00:00.000Z",
    updatedAt: "2026-08-21T11:30:00.000Z",
    ...overrides,
  };
}

test("Category adapter validates and hides backend-only bilingual fields inside the snapshot", () => {
  const result = adapter.parseCategoryResponse(validCategory());
  assert.equal(result.id, 3);
  assert.equal(result.name, "Cookies");
  assert.equal(result.description, "Fresh cookies");
  assert.equal(result.sortAt, 4.5);
  assert.deepEqual(result.backendSnapshot, {
    nameAr: "internal-name",
    descriptionAr: "internal-description",
  });
  assert.equal("nameAr" in result, false);
  assert.equal("descriptionAr" in result, false);
});

test("Category adapter accepts nullable descriptions and image", () => {
  const result = adapter.parseCategoryResponse(validCategory({
    description: null,
    descriptionAr: null,
    image: null,
  }));
  assert.equal(result.description, null);
  assert.equal(result.backendSnapshot.descriptionAr, null);
  assert.equal(result.image, null);
});

test("Category adapter rejects malformed image protocols and relative paths", () => {
  for (const image of ["javascript:alert(1)", "data:image/png;base64,AAAA", "/uploads/a.png"]) {
    assert.throws(() => adapter.parseCategoryResponse(validCategory({ image })), /absolute HTTP\(S\)/u);
  }
});

test("Category adapter rejects image URLs containing credentials", () => {
  assert.throws(
    () => adapter.parseCategoryResponse(validCategory({ image: "https://user:secret@api.example.test/a.png" })),
    /absolute HTTP\(S\)/u,
  );
});

test("Category adapter rejects malformed identifiers", () => {
  for (const id of [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => adapter.parseCategoryResponse(validCategory({ id })), /positive safe integer/u);
  }
});

test("Category adapter rejects malformed dates and sort values", () => {
  assert.throws(() => adapter.parseCategoryResponse(validCategory({ updatedAt: "yesterday" })), /date-time/u);
  assert.throws(() => adapter.parseCategoryResponse(validCategory({ sortAt: Number.POSITIVE_INFINITY })), /finite number/u);
});

test("Paginated Category adapter validates items and metadata", () => {
  const result = adapter.parsePaginatedCategoriesResponse({
    items: [validCategory()],
    meta: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 },
  });
  assert.equal(result.items.length, 1);
  assert.deepEqual(result.meta, { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 });
});

test("Paginated Category adapter rejects invalid metadata", () => {
  assert.throws(
    () => adapter.parsePaginatedCategoriesResponse({
      items: [],
      meta: { page: 0, pageSize: 20, totalItems: 0, totalPages: 0 },
    }),
    /Pagination page/u,
  );
  assert.throws(
    () => adapter.parsePaginatedCategoriesResponse({
      items: [],
      meta: { page: 1, pageSize: 101, totalItems: 0, totalPages: 0 },
    }),
    /pageSize/u,
  );
});

test("Image upload adapter validates the absolute HTTP(S) URL and retains the backend path separately", () => {
  assert.deepEqual(
    adapter.parseCategoryImageUploadResponse({
      path: "/uploads/category.png",
      url: "https://api.example.test/uploads/category.png",
    }),
    {
      path: "/uploads/category.png",
      url: "https://api.example.test/uploads/category.png",
    },
  );
  assert.throws(
    () => adapter.parseCategoryImageUploadResponse({ path: "/uploads/a.png", url: "data:image/png;base64,a" }),
    /absolute HTTP\(S\)/u,
  );
});
