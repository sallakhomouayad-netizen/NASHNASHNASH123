import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const categories = require("../../.phase1-test-dist/features/categories/mappers/category-request-mapper.js");
const ingredients = require("../../.phase1-test-dist/features/ingredients/mappers/ingredient-request-mapper.js");
const products = require("../../.phase1-test-dist/features/products/mappers/product-request-mapper.js");

test("Category create generates nameAr without fabricating descriptionAr", () => {
  const result = categories.mapCategoryCreateRequest({ name: "Cakes", sortAt: 1 });
  assert.equal(result.name, "Cakes");
  assert.match(result.nameAr, /^Abd AL Rahman - Cakes - /u);
  assert.ok(!("descriptionAr" in result));
  assert.ok(!("description" in result));
});

test("Category create preserves optional English description", () => {
  const result = categories.mapCategoryCreateRequest({
    name: "Cakes",
    description: "Fresh cakes",
    sortAt: 1,
  });
  assert.equal(result.description, "Fresh cakes");
});

test("Category update preserves hidden values", () => {
  const result = categories.mapCategoryUpdateRequest(
    { name: "Cakes Updated", sortAt: 2 },
    { nameAr: "existing-ar", descriptionAr: "existing-description-ar" },
  );
  assert.equal(result.nameAr, "existing-ar");
  assert.equal(result.descriptionAr, "existing-description-ar");
});

test("Category image omission preserves, URL replaces, and null removes", () => {
  const snapshot = { nameAr: "existing-ar" };
  const omitted = categories.mapCategoryUpdateRequest({ name: "Cakes", sortAt: 1 }, snapshot);
  const replaced = categories.mapCategoryUpdateRequest(
    { name: "Cakes", sortAt: 1, image: "https://api.example.test/uploads/cake.jpg" },
    snapshot,
  );
  const removed = categories.mapCategoryUpdateRequest({ name: "Cakes", sortAt: 1, image: null }, snapshot);

  assert.ok(!("image" in omitted));
  assert.equal(replaced.image, "https://api.example.test/uploads/cake.jpg");
  assert.equal(removed.image, null);
});

test("Category update regenerates a required hidden name when the snapshot value is invalid", () => {
  const result = categories.mapCategoryUpdateRequest(
    { name: "Cakes", sortAt: 1 },
    { nameAr: "A".repeat(151) },
  );
  assert.match(result.nameAr, /^Abd AL Rahman - Cakes - /u);
  assert.ok(result.nameAr.length <= 150);
});

test("Ingredient create generates compatibility name", () => {
  const result = ingredients.mapIngredientCreateRequest({ name: "Chocolate" });
  assert.match(result.nameAr, /^Abd AL Rahman - Chocolate - /u);
});

test("Ingredient update preserves existing hidden name", () => {
  const result = ingredients.mapIngredientUpdateRequest(
    { name: "Dark Chocolate" },
    { nameAr: "existing-ar" },
  );
  assert.equal(result.nameAr, "existing-ar");
});

test("Product normal create preserves price as string and image verbatim", () => {
  const image = "https://api.example.test/uploads/product.jpg";
  const result = products.mapProductCreateRequest({
    name: "Brownie",
    categoryId: 3,
    price: "12.50",
    image,
  });
  assert.equal(result.price, "12.50");
  assert.equal(typeof result.price, "string");
  assert.equal(result.image, image);
});

test("Product create with Ingredients keeps unique IDs in caller order", () => {
  const result = products.mapProductCreateWithIngredientsRequest({
    name: "Brownie",
    categoryId: 3,
    price: "12.50",
    image: "https://api.example.test/uploads/product.jpg",
    ingredientIds: [5, 2, 9],
  });
  assert.deepEqual(result.ingredientIds, [5, 2, 9]);
});

test("Product aggregate create rejects duplicate Ingredient IDs", () => {
  assert.throws(
    () => products.mapProductCreateWithIngredientsRequest({
      name: "Brownie",
      categoryId: 3,
      price: "12.50",
      image: "https://api.example.test/uploads/product.jpg",
      ingredientIds: [1, 1],
    }),
    /must be unique/u,
  );
});

test("Product aggregate create rejects empty and invalid Ingredient IDs", () => {
  const base = {
    name: "Brownie",
    categoryId: 3,
    price: "12.50",
    image: "https://api.example.test/uploads/product.jpg",
  };
  assert.throws(() => products.mapProductCreateWithIngredientsRequest({ ...base, ingredientIds: [] }), /At least one/u);
  assert.throws(() => products.mapProductCreateWithIngredientsRequest({ ...base, ingredientIds: [0] }), /positive integers/u);
  assert.throws(() => products.mapProductCreateWithIngredientsRequest({ ...base, ingredientIds: [1.5] }), /positive integers/u);
});

test("Product mapper rejects non-string price at runtime", () => {
  assert.throws(
    () => products.mapProductCreateRequest({
      name: "Brownie",
      categoryId: 3,
      price: 12.5,
      image: "https://api.example.test/uploads/product.jpg",
    }),
    /price must remain a string/u,
  );
});

test("Product update preserves hidden values and excludes Ingredient IDs", () => {
  const result = products.mapProductUpdateRequest(
    { name: "Brownie 2", categoryId: 3, price: "13.00" },
    { nameAr: "existing-ar", descriptionAr: "existing-description-ar" },
  );
  assert.equal(result.nameAr, "existing-ar");
  assert.equal(result.descriptionAr, "existing-description-ar");
  assert.ok(!("ingredientIds" in result));
});

test("Product update omits image to preserve it and rejects null removal", () => {
  const omitted = products.mapProductUpdateRequest(
    { name: "Brownie", categoryId: 3, price: "13.00" },
    { nameAr: "existing-ar" },
  );
  assert.ok(!("image" in omitted));
  assert.throws(
    () => products.mapProductUpdateRequest(
      { name: "Brownie", categoryId: 3, price: "13.00", image: null },
      { nameAr: "existing-ar" },
    ),
    /null removal is not supported/u,
  );
});
