import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const categories = require(
  "../../.phase1-test-dist/features/public-menu/mappers/parse-menu-category.js",
);
const products = require(
  "../../.phase1-test-dist/features/public-menu/mappers/parse-menu-product.js",
);
const ingredients = require(
  "../../.phase1-test-dist/features/public-menu/mappers/parse-menu-ingredient.js",
);
const fixtures = require(
  "../../.phase1-test-dist/features/public-menu/fixtures/public-menu-contract-fixtures.js",
);

const validCategory = (overrides = {}) => ({
  ...fixtures.publicMenuCategoryFixture(),
  ...overrides,
});
const validProduct = (overrides = {}) => ({
  ...fixtures.publicMenuProductFixture(),
  ...overrides,
});
const validIngredient = (overrides = {}) => ({
  ...fixtures.publicMenuIngredientFixture(),
  ...overrides,
});

test("Public Category parser accepts evidence-backed nullable text and image fields", () => {
  assert.deepEqual(categories.parseMenuCategory(validCategory()), validCategory());
  assert.deepEqual(
    categories.parseMenuCategory(
      validCategory({ description: null, image: null }),
    ),
    validCategory({ description: null, image: null }),
  );
});

test("Public Category parser accepts literal contract-valid HTTP and HTTPS images", () => {
  assert.equal(
    categories.parseMenuCategory(
      validCategory({ image: "http://media.example.test/category.jpg" }),
    ).image,
    "http://media.example.test/category.jpg",
  );
  assert.equal(
    categories.parseMenuCategory(
      validCategory({ image: "https://media.example.test/category.jpg" }),
    ).image,
    "https://media.example.test/category.jpg",
  );
});

test("Public Category parser rejects malformed and credential-bearing images", () => {
  for (const image of [
    "/uploads/category.jpg",
    "//media.example.test/category.jpg",
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
    "https://user:secret@media.example.test/category.jpg",
    "not a url",
  ]) {
    assert.throws(
      () => categories.parseMenuCategory(validCategory({ image })),
      /absolute HTTP\(S\) URL or null/u,
    );
  }
});

test("Public Category parser rejects object descriptions instead of guessing", () => {
  assert.throws(
    () => categories.parseMenuCategory(validCategory({ description: {} })),
    /description must be a string/u,
  );
});

test("Public Category parser enforces positive safe integer identities", () => {
  for (const id of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "1"]) {
    assert.throws(
      () => categories.parseMenuCategory(validCategory({ id })),
      /positive safe integer/u,
    );
  }
});

test("Public Category parser accepts finite fractional sortAt because the contract does not forbid it", () => {
  assert.equal(
    categories.parseMenuCategory(validCategory({ sortAt: 2.5 })).sortAt,
    2.5,
  );
});

test("Public Category parser rejects non-finite and non-numeric sortAt", () => {
  for (const sortAt of [Number.NaN, Number.POSITIVE_INFINITY, "1", null]) {
    assert.throws(
      () => categories.parseMenuCategory(validCategory({ sortAt })),
      /finite number/u,
    );
  }
});

test("Public Category array parser accepts a valid empty catalogue", () => {
  assert.deepEqual(categories.parseMenuCategoryArray([]), []);
});

test("Public Category array parser rejects non-array roots and malformed members", () => {
  assert.throws(() => categories.parseMenuCategoryArray({}), /must be an array/u);
  assert.throws(
    () => categories.parseMenuCategoryArray([validCategory(), null]),
    /must be an object/u,
  );
});

test("Public Ingredient parser accepts the exact id/name projection", () => {
  assert.deepEqual(
    ingredients.parseMenuIngredient(validIngredient()),
    validIngredient(),
  );
});

test("Public Ingredient parser rejects malformed IDs and names", () => {
  assert.throws(
    () => ingredients.parseMenuIngredient(validIngredient({ id: 0 })),
    /positive safe integer/u,
  );
  assert.throws(
    () => ingredients.parseMenuIngredient(validIngredient({ name: null })),
    /must be a string/u,
  );
});

test("Public Ingredient array parser requires an array", () => {
  assert.deepEqual(ingredients.parseMenuIngredientArray([]), []);
  assert.throws(
    () => ingredients.parseMenuIngredientArray({ items: [] }),
    /must be an array/u,
  );
});

test("Public Product parser preserves decimal price text and Ingredient DTOs", () => {
  const parsed = products.parseMenuProduct(validProduct());
  assert.equal(parsed.price, "12.50");
  assert.equal(typeof parsed.price, "string");
  assert.deepEqual(parsed.ingredients, [validIngredient()]);
});

test("Public Product parser accepts nullable description but requires an image", () => {
  assert.equal(
    products.parseMenuProduct(validProduct({ description: null })).description,
    null,
  );
  assert.throws(
    () => products.parseMenuProduct(validProduct({ image: null })),
    /absolute HTTP\(S\) URL/u,
  );
});

test("Public Product parser rejects numeric and malformed decimal prices", () => {
  for (const price of [12.5, "-1.00", "1.234", "1e3", "NaN", "Infinity", ".50", "1."]) {
    assert.throws(
      () => products.parseMenuProduct(validProduct({ price })),
      /non-negative decimal string/u,
    );
  }
});

test("Public Product parser accepts zero and at most two decimal places", () => {
  for (const price of ["0", "0.0", "0.00", "12", "12.5", "12.50"]) {
    assert.equal(
      products.parseMenuProduct(validProduct({ price })).price,
      price,
    );
  }
});

test("Public Product parser rejects relative, executable, and credential-bearing images", () => {
  for (const image of [
    "/uploads/product.jpg",
    "//media.example.test/product.jpg",
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
    "https://user:secret@media.example.test/product.jpg",
  ]) {
    assert.throws(
      () => products.parseMenuProduct(validProduct({ image })),
      /absolute HTTP\(S\) URL/u,
    );
  }
});

test("Public Product parser rejects malformed Ingredient collections", () => {
  assert.throws(
    () => products.parseMenuProduct(validProduct({ ingredients: null })),
    /must be an array/u,
  );
  assert.throws(
    () =>
      products.parseMenuProduct(
        validProduct({ ingredients: [validIngredient({ id: "1" })] }),
      ),
    /positive safe integer/u,
  );
});

test("Public Product parser rejects object descriptions and string IDs", () => {
  assert.throws(
    () => products.parseMenuProduct(validProduct({ description: {} })),
    /description must be a string/u,
  );
  assert.throws(
    () => products.parseMenuProduct(validProduct({ categoryId: "1" })),
    /positive safe integer/u,
  );
});

test("Public Product array parser distinguishes valid empty arrays from malformed roots", () => {
  assert.deepEqual(products.parseMenuProductArray([]), []);
  assert.throws(() => products.parseMenuProductArray(null), /must be an array/u);
});


test("Public parsers reject missing required fields", () => {
  const category = validCategory();
  delete category.name;
  assert.throws(
    () => categories.parseMenuCategory(category),
    /name must be a string/u,
  );

  const product = validProduct();
  delete product.ingredients;
  assert.throws(
    () => products.parseMenuProduct(product),
    /Ingredients must be an array/u,
  );
});

test("Public Product parser accepts literal contract-valid HTTP media", () => {
  const image = "http://media.example.test/products/cake.jpg";
  assert.equal(
    products.parseMenuProduct(validProduct({ image })).image,
    image,
  );
});

test("long contract content is preserved without parser truncation", () => {
  const { category, product } = fixtures.PUBLIC_MENU_LONG_CONTENT_FIXTURE;
  assert.equal(
    categories.parseMenuCategory(category).name,
    category.name,
  );
  assert.equal(
    products.parseMenuProduct(product).description,
    product.description,
  );
  assert.equal(
    products.parseMenuProduct(product).ingredients.length,
    product.ingredients.length,
  );
});
