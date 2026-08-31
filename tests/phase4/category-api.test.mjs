import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createCategoryApi } = require("../../.phase1-test-dist/features/categories/api/category-api.js");

function category(overrides = {}) {
  return {
    id: 1,
    name: "Cookies",
    nameAr: "internal",
    description: null,
    descriptionAr: null,
    sortAt: 1,
    image: null,
    createdAt: "2026-08-20T10:00:00.000Z",
    updatedAt: "2026-08-21T10:00:00.000Z",
    ...overrides,
  };
}

function createTransport(responseFactory) {
  const calls = [];
  return {
    calls,
    transport: {
      async request(options) {
        calls.push(options);
        return responseFactory(options);
      },
    },
  };
}

test("Category list uses the exact endpoint, server query, and Accept-Language en", async () => {
  const fake = createTransport(() => ({
    items: [category()],
    meta: { page: 2, pageSize: 20, totalItems: 25, totalPages: 2 },
  }));
  const api = createCategoryApi(fake.transport);

  const result = await api.listCategories({ page: 2, pageSize: 20, search: "cake" });

  assert.equal(result.meta.page, 2);
  assert.deepEqual(fake.calls[0], {
    path: "admin/categories",
    query: { page: 2, pageSize: 20, search: "cake" },
    headers: { "Accept-Language": "en" },
    signal: undefined,
  });
});

test("Category list omits blank optional search at the API boundary", async () => {
  const fake = createTransport(() => ({ items: [], meta: { page: 1, pageSize: 10, totalItems: 0, totalPages: 0 } }));
  const api = createCategoryApi(fake.transport);
  await api.listCategories({ page: 1, pageSize: 10 });
  assert.deepEqual(fake.calls[0].query, { page: 1, pageSize: 10 });
});

test("get Category uses the exact protected resource path without Accept-Language", async () => {
  const fake = createTransport(() => category({ id: 8 }));
  const api = createCategoryApi(fake.transport);
  const result = await api.getCategory(8);
  assert.equal(result.id, 8);
  assert.equal(fake.calls[0].path, "admin/categories/8");
  assert.equal(fake.calls[0].headers, undefined);
});

test("create Category posts the provided mapped DTO unchanged", async () => {
  const request = { name: "Cookies", nameAr: "internal", sortAt: 7, image: "https://api.example.test/c.png" };
  const fake = createTransport(() => category({ sortAt: 7, image: request.image }));
  const api = createCategoryApi(fake.transport);
  await api.createCategory(request);
  assert.equal(fake.calls[0].method, "POST");
  assert.equal(fake.calls[0].path, "admin/categories");
  assert.deepEqual(fake.calls[0].body, request);
});

test("update Category uses PUT and preserves explicit image null semantics", async () => {
  const request = { name: "Cookies", nameAr: "internal", sortAt: 7, image: null };
  const fake = createTransport(() => category({ sortAt: 7, image: null }));
  const api = createCategoryApi(fake.transport);
  await api.updateCategory(4, request);
  assert.equal(fake.calls[0].method, "PUT");
  assert.equal(fake.calls[0].path, "admin/categories/4");
  assert.equal(fake.calls[0].body.image, null);
});

test("delete Category uses DELETE and no response body", async () => {
  const fake = createTransport(() => undefined);
  const api = createCategoryApi(fake.transport);
  await api.deleteCategory(9);
  assert.deepEqual(fake.calls[0], {
    path: "admin/categories/9",
    method: "DELETE",
    signal: undefined,
    responseType: "none",
  });
});

test("Category API rejects unsafe resource identifiers before transport", async () => {
  const fake = createTransport(() => category());
  const api = createCategoryApi(fake.transport);
  await assert.rejects(() => api.getCategory(0), /positive safe integer/u);
  await assert.rejects(() => api.deleteCategory(1.5), /positive safe integer/u);
  assert.equal(fake.calls.length, 0);
});

test("image upload uses POST multipart field named image and trusts only validated response url", async () => {
  const fake = createTransport(() => ({
    path: "/uploads/category.png",
    url: "https://api.example.test/uploads/category.png",
  }));
  const api = createCategoryApi(fake.transport);
  const file = new File(["image"], "category.png", { type: "image/png" });
  const result = await api.uploadCategoryImage(file);

  assert.equal(result.url, "https://api.example.test/uploads/category.png");
  assert.equal(fake.calls[0].path, "admin/categories/images");
  assert.equal(fake.calls[0].method, "POST");
  assert.ok(fake.calls[0].body instanceof FormData);
  assert.equal(fake.calls[0].body.get("image").name, "category.png");
});
