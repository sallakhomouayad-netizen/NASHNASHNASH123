import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createProductApi } = require("../../.phase1-test-dist/features/products/api/product-api.js");
const {
  mapProductCreateRequest,
  mapProductCreateWithIngredientsRequest,
  mapProductUpdateRequest,
} = require("../../.phase1-test-dist/features/products/mappers/product-request-mapper.js");

const productDto = {
  id: 1,
  name: "Chocolate Cake",
  nameAr: "كيك",
  categoryId: 2,
  description: null,
  descriptionAr: null,
  price: "12.50",
  isAvailable: true,
  image: "http://localhost:3500/uploads/a.jpg",
  createdAt: "2026-08-20T13:09:30.883Z",
  updatedAt: "2026-08-20T13:09:30.883Z",
};

function recorder(result = productDto) {
  const calls = [];
  return {
    calls,
    api: createProductApi({
      request: async (options) => {
        calls.push(options);
        return typeof result === "function" ? result(options) : result;
      },
    }),
  };
}

test("the catalogue reads /details so ingredients arrive without an N+1", async () => {
  const { calls, api } = recorder({
    items: [{ ...productDto, ingredients: [] }],
    meta: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 },
  });

  await api.listProductDetails({ page: 1, pageSize: 20, search: "cake" });

  assert.equal(calls[0].path, "admin/products/details");
  assert.deepEqual(calls[0].query, { page: 1, pageSize: 20, search: "cake" });
  // The contract does not declare Accept-Language here, and the integration
  // note says not to send it just to steer Product search.
  assert.equal(calls[0].headers, undefined);
});

test("advanced search uses q, not search, and refuses an empty term", async () => {
  const { calls, api } = recorder({
    items: [],
    meta: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 },
  });

  await api.advancedSearchProducts({ page: 1, pageSize: 20, q: "pistachio" });

  assert.equal(calls[0].path, "admin/products/search/advanced");
  assert.deepEqual(calls[0].query, { page: 1, pageSize: 20, q: "pistachio" });

  // `q` is a required parameter, so there is no "list everything" advanced mode.
  await assert.rejects(
    () => api.advancedSearchProducts({ page: 1, pageSize: 20, q: "   " }),
    TypeError,
  );
});

test("restrictive and aggregate delete are separate calls to separate endpoints", async () => {
  const { calls, api } = recorder(undefined);

  await api.deleteProduct(5);
  await api.deleteProductWithIngredients(5);

  assert.deepEqual(
    calls.map((c) => `${c.method} ${c.path}`),
    ["DELETE admin/products/5", "DELETE admin/products/5/with-ingredients"],
  );
  // The aggregate delete takes no request body, per the integration note.
  assert.equal(calls[1].body, undefined);
  assert.equal(calls[0].responseType, "none");
  assert.equal(calls[1].responseType, "none");
});

test("availability is its own PATCH with a boolean DTO", async () => {
  const { calls, api } = recorder();

  await api.setProductAvailability(5, false);

  assert.equal(calls[0].method, "PATCH");
  assert.equal(calls[0].path, "admin/products/5/availability");
  assert.deepEqual(calls[0].body, { isAvailable: false });

  await assert.rejects(() => api.setProductAvailability(5, "false"), TypeError);
});

test("ingredient assignment uses the two-segment path in both directions", async () => {
  const { calls, api } = recorder(undefined);

  await api.assignProductIngredient(5, 9);
  await api.unassignProductIngredient(5, 9);

  assert.deepEqual(
    calls.map((c) => `${c.method} ${c.path}`),
    [
      "POST admin/products/5/ingredients/9",
      "DELETE admin/products/5/ingredients/9",
    ],
  );
});

test("invalid ids fail locally instead of composing a nonsense URL", async () => {
  const { api } = recorder();

  await assert.rejects(() => api.getProduct(0), TypeError);
  await assert.rejects(() => api.deleteProduct(-1), TypeError);
  await assert.rejects(() => api.assignProductIngredient(1, 0), TypeError);
  await assert.rejects(() => api.setProductAvailability(1.5, true), TypeError);
  await assert.rejects(
    () => api.listProductDetails({ page: 1, pageSize: 101 }),
    TypeError,
  );
});

test("the image upload posts multipart form data under the `image` field", async () => {
  const { calls, api } = recorder({
    path: "/uploads/a.jpg",
    url: "http://localhost:3500/uploads/a.jpg",
  });

  const file = new File([new Uint8Array([1, 2, 3])], "a.jpg", { type: "image/jpeg" });
  const upload = await api.uploadProductImage(file);

  assert.equal(calls[0].path, "admin/products/images");
  assert.ok(calls[0].body instanceof FormData);
  assert.equal(calls[0].body.get("image").name, "a.jpg");
  assert.equal(upload.url, "http://localhost:3500/uploads/a.jpg");
});

// ---------------------------------------------------------------- mappers ---

test("create sends a required image and a string price", () => {
  const request = mapProductCreateRequest({
    name: "Chocolate Cake",
    categoryId: 2,
    price: "12.50",
    image: "http://localhost:3500/uploads/a.jpg",
  });

  assert.equal(request.price, "12.50");
  assert.equal(typeof request.price, "string");
  assert.equal(request.image, "http://localhost:3500/uploads/a.jpg");
  assert.ok(request.nameAr.length > 0);
});

test("the aggregate create requires at least one unique ingredient id", () => {
  const request = mapProductCreateWithIngredientsRequest({
    name: "Hazelnut Brownie",
    categoryId: 1,
    price: "11.50",
    image: "http://localhost:3500/uploads/b.jpg",
    ingredientIds: [1, 2],
  });
  assert.deepEqual(request.ingredientIds, [1, 2]);

  // Duplicates are a documented VALIDATION_FAILED, so they never leave the client.
  assert.throws(
    () =>
      mapProductCreateWithIngredientsRequest({
        name: "x",
        categoryId: 1,
        price: "1.00",
        image: "http://localhost:3500/uploads/b.jpg",
        ingredientIds: [1, 1],
      }),
    TypeError,
  );

  // An empty list must use POST /admin/products instead.
  assert.throws(
    () =>
      mapProductCreateWithIngredientsRequest({
        name: "x",
        categoryId: 1,
        price: "1.00",
        image: "http://localhost:3500/uploads/b.jpg",
        ingredientIds: [],
      }),
    TypeError,
  );
});

test("update omits image to preserve it, and refuses null because removal is unsupported", () => {
  const preserved = mapProductUpdateRequest(
    { name: "Cake", categoryId: 2, price: "12.50" },
    { nameAr: "كيك", descriptionAr: null },
  );
  assert.equal("image" in preserved, false);
  assert.equal(preserved.nameAr, "كيك");

  const replaced = mapProductUpdateRequest(
    {
      name: "Cake",
      categoryId: 2,
      price: "12.50",
      image: "http://localhost:3500/uploads/new.jpg",
    },
    { nameAr: "كيك" },
  );
  assert.equal(replaced.image, "http://localhost:3500/uploads/new.jpg");

  // `UpdateProductDto.image` is not nullable, unlike the Category equivalent.
  assert.throws(
    () =>
      mapProductUpdateRequest(
        { name: "Cake", categoryId: 2, price: "12.50", image: null },
        { nameAr: "كيك" },
      ),
    TypeError,
  );
});

test("a numeric price is refused by the mapper before it can reach the wire", () => {
  assert.throws(
    () =>
      mapProductCreateRequest({
        name: "Cake",
        categoryId: 2,
        price: 12.5,
        image: "http://localhost:3500/uploads/a.jpg",
      }),
    TypeError,
  );
});

test("an existing Arabic name is reused rather than regenerated on update", () => {
  const request = mapProductUpdateRequest(
    { name: "Renamed", categoryId: 2, price: "1.00" },
    { nameAr: "الاسم الأصلي" },
  );
  assert.equal(request.nameAr, "الاسم الأصلي");
});
