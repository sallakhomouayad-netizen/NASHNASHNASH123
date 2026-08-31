import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  parseIngredientResponse,
  parsePaginatedIngredientsResponse,
  parseIngredientArrayResponse,
} = require("../../.phase1-test-dist/features/ingredients/model/ingredient-response-adapter.js");
const {
  buildIngredientListSearchParams,
  parseIngredientListState,
  withIngredientPage,
  withIngredientPageSize,
  withIngredientSearch,
} = require("../../.phase1-test-dist/features/ingredients/model/ingredient-list-state.js");
const {
  mapIngredientDeleteError,
  mapIngredientSaveError,
} = require("../../.phase1-test-dist/features/ingredients/model/ingredient-errors.js");
const {
  createIngredientApi,
} = require("../../.phase1-test-dist/features/ingredients/api/ingredient-api.js");
const { ApiRequestError } = require("../../.phase1-test-dist/lib/api/errors/api-error.js");

const ingredientDto = {
  id: 3,
  name: "Cocoa",
  nameAr: "كاكاو",
  createdAt: "2026-08-20T13:07:23.485Z",
  updatedAt: "2026-08-21T09:00:00.000Z",
};

test("an Ingredient is parsed with its Arabic name kept out of the UI model", () => {
  const ingredient = parseIngredientResponse(ingredientDto);

  assert.equal(ingredient.id, 3);
  assert.equal(ingredient.name, "Cocoa");
  assert.equal(ingredient.backendSnapshot.nameAr, "كاكاو");
  assert.equal("nameAr" in ingredient, false);
});

test("a malformed Ingredient response is rejected instead of half-parsed", () => {
  assert.throws(() => parseIngredientResponse({ ...ingredientDto, id: 0 }), TypeError);
  assert.throws(() => parseIngredientResponse({ ...ingredientDto, name: 42 }), TypeError);
  assert.throws(() => parseIngredientResponse({ ...ingredientDto, createdAt: "nope" }), TypeError);
  assert.throws(() => parseIngredientResponse(null), TypeError);
});

test("the paginated envelope is parsed with its metadata", () => {
  const result = parsePaginatedIngredientsResponse({
    items: [ingredientDto],
    meta: { page: 1, pageSize: 20, totalItems: 2, totalPages: 1 },
  });

  assert.equal(result.items.length, 1);
  assert.equal(result.meta.totalItems, 2);
});

test("the product-ingredients endpoint returns a bare array, not an envelope", () => {
  const items = parseIngredientArrayResponse([ingredientDto, { ...ingredientDto, id: 4 }]);
  assert.deepEqual(items.map((i) => i.id), [3, 4]);

  assert.throws(() => parseIngredientArrayResponse({ items: [] }), TypeError);
});

test("ingredient list state round-trips and omits defaults from the URL", () => {
  const state = parseIngredientListState(new URLSearchParams("page=2&pageSize=50&search=co"));
  assert.deepEqual(state, { page: 2, pageSize: 50, search: "co" });
  assert.equal(buildIngredientListSearchParams(state).toString(), "page=2&pageSize=50&search=co");
  assert.equal(
    buildIngredientListSearchParams({ page: 1, pageSize: 20 }).toString(),
    "",
  );
});

test("searching resets to page 1 and a blank search clears the parameter", () => {
  const state = { page: 4, pageSize: 20, search: "old" };
  assert.deepEqual(withIngredientSearch(state, "new"), { page: 1, pageSize: 20, search: "new" });
  assert.deepEqual(withIngredientSearch(state, "   "), { page: 1, pageSize: 20 });
});

test("page size changes reset paging and reject unsupported sizes", () => {
  const state = { page: 9, pageSize: 20, search: "x" };
  assert.deepEqual(withIngredientPageSize(state, 50), { page: 1, pageSize: 50, search: "x" });
  assert.deepEqual(withIngredientPageSize(state, 999), { page: 1, pageSize: 20, search: "x" });
});

test("an invalid page number falls back to the first page", () => {
  assert.equal(withIngredientPage({ page: 1, pageSize: 20 }, -3).page, 1);
  assert.equal(withIngredientPage({ page: 1, pageSize: 20 }, 1.5).page, 1);
  assert.equal(parseIngredientListState(new URLSearchParams("page=0")).page, 1);
});

test("search text is trimmed and capped at the contract's 150 characters", () => {
  const long = "x".repeat(200);
  assert.equal(parseIngredientListState(new URLSearchParams(`search=${long}`)).search.length, 150);
});

function apiError(details) {
  return new ApiRequestError({
    kind: "api",
    status: 409,
    message: "conflict",
    fieldErrors: [],
    ...details,
  });
}

test("INGREDIENT_IN_USE is explained as an in-use conflict, not a generic failure", () => {
  const message = mapIngredientDeleteError(apiError({ code: "INGREDIENT_IN_USE" }));
  assert.match(message, /still assigned/iu);
  assert.match(message, /remove it from those products/iu);
});

test("a deleted-elsewhere ingredient reports 404 plainly", () => {
  assert.match(
    mapIngredientDeleteError(apiError({ status: 404, code: "INGREDIENT_NOT_FOUND" })),
    /no longer exists/iu,
  );
});

test("a duplicate ingredient name maps to the name field", () => {
  assert.equal(
    mapIngredientSaveError(apiError({ code: "INGREDIENT_NAME_ALREADY_EXISTS" })).fields.name,
    "An ingredient with this name already exists.",
  );
});

test("an Arabic-only conflict never leaks the hidden compatibility field", () => {
  const mapped = mapIngredientSaveError(
    apiError({ code: "INGREDIENT_ARABIC_NAME_ALREADY_EXISTS" }),
  );
  assert.ok(mapped.form);
  assert.equal(mapped.form.includes("nameAr"), false);
  assert.equal(mapped.form.includes("Arabic"), false);
});

test("the list request sends Accept-Language: en, which the contract requires here", async () => {
  const calls = [];
  const api = createIngredientApi({
    request: async (options) => {
      calls.push(options);
      return { items: [], meta: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } };
    },
  });

  await api.listIngredients({ page: 1, pageSize: 20, search: "cocoa" });

  assert.equal(calls[0].path, "admin/ingredients");
  assert.deepEqual(calls[0].query, { page: 1, pageSize: 20, search: "cocoa" });
  assert.deepEqual(calls[0].headers, { "Accept-Language": "en" });
});

test("mutations target the exact contract paths and expect no body on delete", async () => {
  const calls = [];
  const api = createIngredientApi({
    request: async (options) => {
      calls.push(options);
      return ingredientDto;
    },
  });

  await api.createIngredient({ name: "Cocoa", nameAr: "كاكاو" });
  await api.updateIngredient(3, { name: "Cocoa", nameAr: "كاكاو" });
  await api.deleteIngredient(3);
  await api.getIngredient(3);

  assert.deepEqual(
    calls.map((c) => `${c.method ?? "GET"} ${c.path}`),
    [
      "POST admin/ingredients",
      "PUT admin/ingredients/3",
      "DELETE admin/ingredients/3",
      "GET admin/ingredients/3",
    ],
  );
  assert.equal(calls[2].responseType, "none");
});

test("invalid ids and pagination fail locally rather than as a backend 400", async () => {
  const api = createIngredientApi({ request: async () => ingredientDto });

  await assert.rejects(() => api.getIngredient(0), TypeError);
  await assert.rejects(() => api.getIngredient(-1), TypeError);
  await assert.rejects(() => api.deleteIngredient(1.5), TypeError);
  await assert.rejects(
    () => api.listIngredients({ page: 1, pageSize: 101 }),
    TypeError,
  );
  await assert.rejects(
    () => api.listIngredients({ page: 0, pageSize: 20 }),
    TypeError,
  );
  await assert.rejects(
    () => api.listIngredients({ page: 1, pageSize: 20, search: "x".repeat(151) }),
    TypeError,
  );
});
