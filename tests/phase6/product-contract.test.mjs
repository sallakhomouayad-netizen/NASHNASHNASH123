import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  formatPriceForDisplay,
  isAllowedPriceInput,
  normalizePriceForTransport,
  validatePriceInput,
} = require("../../.phase1-test-dist/features/products/model/product-price.js");
const {
  diffIngredientAssignments,
  isEmptyAssignmentDiff,
  toUniqueIngredientIds,
} = require("../../.phase1-test-dist/features/products/model/ingredient-assignment.js");
const {
  parseProductResponse,
  parsePaginatedProductDetailsResponse,
  parseProductImageUploadResponse,
} = require("../../.phase1-test-dist/features/products/model/product-response-adapter.js");
const {
  buildProductListSearchParams,
  parseProductListState,
  usesAdvancedSearch,
  withProductSearch,
  withProductSearchMode,
} = require("../../.phase1-test-dist/features/products/model/product-list-state.js");
const {
  mapProductSaveError,
  isProductHasAssignedIngredientsError,
} = require("../../.phase1-test-dist/features/products/model/product-errors.js");
const { ApiRequestError } = require("../../.phase1-test-dist/lib/api/errors/api-error.js");

// ---------------------------------------------------------------- price ----

test("price stays a decimal string end to end and never becomes a number", () => {
  // The defect this guards: Number("12.50") -> 12.5 -> "12.5" on the wire.
  assert.equal(normalizePriceForTransport("12.50"), "12.50");
  assert.equal(normalizePriceForTransport("12.5"), "12.5");
  assert.equal(normalizePriceForTransport("0.05"), "0.05");
  assert.equal(normalizePriceForTransport("2000"), "2000");
  assert.equal(normalizePriceForTransport("007.50"), "7.50");
  assert.equal(normalizePriceForTransport("12."), "12");
  assert.equal(normalizePriceForTransport("  9.99  "), "9.99");
  assert.equal(normalizePriceForTransport("0"), "0");
});

test("prices the backend contract forbids are rejected", () => {
  for (const bad of ["", "-1", "1.234", "abc", "1,5", "1e3", ".", "1.2.3", "-0.50"]) {
    assert.equal(normalizePriceForTransport(bad), undefined, bad);
  }
});

test("price keystrokes are constrained to at most two decimal places", () => {
  for (const good of ["", "1", "12", "12.", "12.5", "12.50", "0.05"]) {
    assert.equal(isAllowedPriceInput(good), true, good);
  }
  for (const bad of ["12.505", "-1", "1a", "1,5", "1".repeat(13)]) {
    assert.equal(isAllowedPriceInput(bad), false, bad);
  }
});

test("price validation produces field copy only for genuinely invalid input", () => {
  assert.equal(validatePriceInput("12.50"), undefined);
  assert.match(validatePriceInput(""), /required/iu);
  assert.match(validatePriceInput("1.234"), /two decimal places/iu);
});

test("display formatting groups thousands without altering the stored value", () => {
  assert.equal(formatPriceForDisplay("2000"), "2,000.00");
  assert.equal(formatPriceForDisplay("12.5"), "12.50");
  assert.equal(formatPriceForDisplay("1234567.89"), "1,234,567.89");
});

// ------------------------------------------------- ingredient assignment ----

test("the assignment diff is minimal and deterministic", () => {
  const diff = diffIngredientAssignments([1, 2, 3], [3, 4, 2]);
  assert.deepEqual(diff.toAssign, [4]);
  assert.deepEqual(diff.toUnassign, [1]);
  assert.equal(isEmptyAssignmentDiff(diff), false);
});

test("an unchanged selection produces no assignment requests at all", () => {
  const diff = diffIngredientAssignments([2, 1], [1, 2]);
  assert.deepEqual(diff.toAssign, []);
  assert.deepEqual(diff.toUnassign, []);
  assert.equal(isEmptyAssignmentDiff(diff), true);
});

test("clearing every ingredient unassigns all of them", () => {
  const diff = diffIngredientAssignments([5, 9], []);
  assert.deepEqual(diff.toAssign, []);
  assert.deepEqual(diff.toUnassign, [5, 9]);
});

test("ingredientIds are deduplicated because duplicates are a documented 400", () => {
  assert.deepEqual(toUniqueIngredientIds([2, 1, 2, 3, 1]), [1, 2, 3]);
  assert.deepEqual(toUniqueIngredientIds([]), []);
});

test("non-positive or non-integer ingredient ids are rejected locally", () => {
  for (const bad of [[0], [-1], [1.5], [Number.NaN]]) {
    assert.throws(() => toUniqueIngredientIds(bad), TypeError);
  }
});

// -------------------------------------------------------------- adapters ----

const productDto = {
  id: 1,
  name: "Chocolate Cake",
  nameAr: "كيك الشوكولاتة",
  categoryId: 2,
  description: "Rich",
  descriptionAr: "غني",
  price: "12.50",
  isAvailable: true,
  image: "http://localhost:3500/uploads/a.jpg",
  createdAt: "2026-08-20T13:09:30.883Z",
  updatedAt: "2026-08-20T13:09:30.883Z",
};

test("a Product response is parsed and its bilingual fields stay in the snapshot", () => {
  const product = parseProductResponse(productDto);

  assert.equal(product.price, "12.50");
  assert.equal(product.isAvailable, true);
  assert.equal(product.image, "http://localhost:3500/uploads/a.jpg");
  assert.equal(product.backendSnapshot.nameAr, "كيك الشوكولاتة");
  // Arabic values must never appear on the public model surface.
  assert.equal("nameAr" in product, false);
  assert.equal("descriptionAr" in product, false);
});

test("a null description is preserved rather than coerced to an empty string", () => {
  const product = parseProductResponse({ ...productDto, description: null, descriptionAr: null });
  assert.equal(product.description, null);
});

test("a Product with a non-decimal price is rejected as a contract violation", () => {
  assert.throws(() => parseProductResponse({ ...productDto, price: 12.5 }), TypeError);
  assert.throws(() => parseProductResponse({ ...productDto, price: "12.505" }), TypeError);
});

test("a Product image that is not an absolute http(s) URL is rejected", () => {
  for (const bad of ["javascript:alert(1)", "/uploads/a.jpg", "data:image/png;base64,AAA", ""]) {
    assert.throws(() => parseProductResponse({ ...productDto, image: bad }), TypeError, bad);
  }
});

test("the details endpoint exposes ingredients[], not the junction shape", () => {
  const result = parsePaginatedProductDetailsResponse({
    items: [
      {
        ...productDto,
        ingredients: [
          {
            id: 7,
            name: "Cocoa",
            nameAr: "كاكاو",
            createdAt: "2026-08-20T13:07:23.485Z",
            updatedAt: "2026-08-20T13:07:23.485Z",
          },
        ],
      },
    ],
    meta: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 },
  });

  assert.equal(result.items[0].ingredients.length, 1);
  assert.equal(result.items[0].ingredients[0].name, "Cocoa");
  assert.equal("nameAr" in result.items[0].ingredients[0], false);
  assert.equal(result.meta.totalItems, 1);
});

test("the upload response keeps the absolute url and never substitutes path", () => {
  const upload = parseProductImageUploadResponse({
    path: "/uploads/a.jpg",
    url: "http://localhost:3500/uploads/a.jpg",
  });
  assert.equal(upload.url, "http://localhost:3500/uploads/a.jpg");
  assert.equal(upload.path, "/uploads/a.jpg");

  // A relative `url` is a contract violation, not something to reconstruct.
  assert.throws(
    () => parseProductImageUploadResponse({ path: "/uploads/a.jpg", url: "/uploads/a.jpg" }),
    TypeError,
  );
});

// ------------------------------------------------------------ list state ----

test("product list state round-trips through the URL and drops defaults", () => {
  const state = parseProductListState(new URLSearchParams("page=3&pageSize=50&search=cake"));
  assert.deepEqual(state, { page: 3, pageSize: 50, search: "cake", mode: "products" });
  assert.equal(buildProductListSearchParams(state).toString(), "page=3&pageSize=50&search=cake");

  const defaults = parseProductListState(new URLSearchParams(""));
  assert.deepEqual(defaults, { page: 1, pageSize: 20, mode: "products" });
  assert.equal(buildProductListSearchParams(defaults).toString(), "");
});

test("an out-of-range or unknown pageSize falls back to the default", () => {
  assert.equal(parseProductListState(new URLSearchParams("pageSize=1000")).pageSize, 20);
  assert.equal(parseProductListState(new URLSearchParams("pageSize=7")).pageSize, 20);
  assert.equal(parseProductListState(new URLSearchParams("pageSize=abc")).pageSize, 20);
});

test("changing the search or the mode resets to page 1", () => {
  const state = { page: 5, pageSize: 20, search: "old", mode: "products" };
  assert.equal(withProductSearch(state, "new").page, 1);
  assert.equal(withProductSearchMode(state, "ingredients").page, 1);
});

test("advanced search is only used when there is a term, because q is required", () => {
  assert.equal(usesAdvancedSearch({ page: 1, pageSize: 20, mode: "ingredients" }), false);
  assert.equal(
    usesAdvancedSearch({ page: 1, pageSize: 20, mode: "ingredients", search: "pistachio" }),
    true,
  );
  assert.equal(
    usesAdvancedSearch({ page: 1, pageSize: 20, mode: "products", search: "pistachio" }),
    false,
  );
});

test("the mode is only serialized when it changes behaviour", () => {
  assert.equal(
    buildProductListSearchParams({ page: 1, pageSize: 20, mode: "ingredients" }).toString(),
    "",
  );
  assert.equal(
    buildProductListSearchParams({
      page: 1,
      pageSize: 20,
      mode: "ingredients",
      search: "nut",
    }).toString(),
    "search=nut&mode=ingredients",
  );
});

test("an unknown mode in the URL falls back to the default rather than throwing", () => {
  assert.equal(parseProductListState(new URLSearchParams("mode=categories")).mode, "products");
});

// ---------------------------------------------------------------- errors ----

function apiError(details) {
  return new ApiRequestError({
    kind: "api",
    status: 409,
    message: "conflict",
    fieldErrors: [],
    ...details,
  });
}

test("the restrictive delete's 409 is distinguished from every other conflict", () => {
  assert.equal(
    isProductHasAssignedIngredientsError(
      apiError({ code: "PRODUCT_HAS_ASSIGNED_INGREDIENTS" }),
    ),
    true,
  );
  assert.equal(
    isProductHasAssignedIngredientsError(apiError({ code: "PRODUCT_UNIQUE_CONFLICT" })),
    false,
  );
  assert.equal(isProductHasAssignedIngredientsError(new Error("boom")), false);
});

test("stable codes drive field mapping, not localized message text", () => {
  assert.equal(
    mapProductSaveError(apiError({ code: "PRODUCT_NAME_ALREADY_EXISTS" })).fields.name,
    "A product with this name already exists in this category.",
  );
  assert.equal(
    mapProductSaveError(apiError({ status: 400, code: "PRODUCT_CATEGORY_NOT_FOUND" })).fields
      .categoryId,
    "This category no longer exists. Choose another category.",
  );
  assert.match(
    mapProductSaveError(apiError({ status: 404, code: "INGREDIENT_NOT_FOUND" })).fields
      .ingredientIds,
    /no longer exist/iu,
  );
});

test("an image-reference rejection is reported on the image field", () => {
  for (const code of [
    "PRODUCT_IMAGE_REFERENCE_NOT_FOUND",
    "IMAGE_URL_NOT_MANAGED",
    "IMAGE_URL_ORIGIN_MISMATCH",
  ]) {
    assert.match(mapProductSaveError(apiError({ status: 400, code })).fields.image, /image/iu, code);
  }
});

test("backend-only Arabic field errors never surface the hidden field name", () => {
  const mapped = mapProductSaveError(
    apiError({
      status: 400,
      code: "VALIDATION_FAILED",
      fieldErrors: [{ field: "nameAr", code: "MAX_LENGTH", message: "too long" }],
    }),
  );

  assert.ok(mapped.form);
  assert.equal(mapped.form.includes("nameAr"), false);
  assert.equal(mapped.form.includes("Arabic"), false);
});

test("field validation errors are mapped from errors[] to the visible fields", () => {
  const mapped = mapProductSaveError(
    apiError({
      status: 400,
      code: "VALIDATION_FAILED",
      fieldErrors: [
        { field: "name", code: "REQUIRED", message: "x" },
        { field: "price", code: "INVALID_FORMAT", message: "x" },
      ],
    }),
  );

  assert.match(mapped.fields.name, /required/iu);
  assert.match(mapped.fields.price, /valid price/iu);
});
