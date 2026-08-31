import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { ApiRequestError } = require(
  "../../.phase1-test-dist/lib/api/errors/api-error.js",
);
const {
  createPublicMenuSnapshot,
  getInitialPublicMenuCategoryId,
  mapPublicMenuSnapshot,
  orderPublicMenuCategories,
} = require(
  "../../.phase1-test-dist/features/public-menu/mappers/map-public-menu.js",
);
const { loadPublicMenuSnapshot } = require(
  "../../.phase1-test-dist/features/public-menu/api/load-public-menu-snapshot.js",
);
const fixtures = require(
  "../../.phase1-test-dist/features/public-menu/fixtures/public-menu-contract-fixtures.js",
);

test("Category ordering is ascending by sortAt and stable for equal values", () => {
  const ordered = orderPublicMenuCategories([
    fixtures.publicMenuCategoryFixture({ id: 1, name: "first equal", sortAt: 2 }),
    fixtures.publicMenuCategoryFixture({ id: 2, name: "earliest", sortAt: 1 }),
    fixtures.publicMenuCategoryFixture({ id: 3, name: "second equal", sortAt: 2 }),
  ]);

  assert.deepEqual(
    ordered.map((category) => category.id),
    [2, 1, 3],
  );
});

test("future initial Category derives from sorted Admin order rather than a magic ID", () => {
  const snapshot = mapPublicMenuSnapshot(
    [
      fixtures.publicMenuCategoryFixture({ id: 20, sortAt: 5 }),
      fixtures.publicMenuCategoryFixture({ id: 10, sortAt: 1 }),
    ],
    [],
  );

  assert.equal(getInitialPublicMenuCategoryId(snapshot), 10);
  assert.equal(getInitialPublicMenuCategoryId({ categories: [], products: [] }), undefined);
});

test("snapshot preserves numeric IDs, decimal price text, nullable fields, and Ingredient records", () => {
  const snapshot = mapPublicMenuSnapshot(
    [fixtures.publicMenuCategoryFixture({ description: null, image: null })],
    [fixtures.publicMenuProductFixture({ description: null, price: "12.50" })],
  );

  assert.equal(snapshot.categories[0].id, 1);
  assert.equal(snapshot.categories[0].description, null);
  assert.equal(snapshot.categories[0].image, null);
  assert.equal(snapshot.products[0].price, "12.50");
  assert.equal(typeof snapshot.products[0].price, "string");
  assert.deepEqual(snapshot.products[0].ingredients, [
    fixtures.publicMenuIngredientFixture(),
  ]);
});


test("snapshot rejects duplicate Category and Product identities", () => {
  assert.throws(
    () =>
      mapPublicMenuSnapshot(
        [
          fixtures.publicMenuCategoryFixture({ id: 1 }),
          fixtures.publicMenuCategoryFixture({ id: 1, sortAt: 2 }),
        ],
        [],
      ),
    /Category IDs must be unique/u,
  );

  assert.throws(
    () =>
      mapPublicMenuSnapshot(
        [fixtures.publicMenuCategoryFixture({ id: 1 })],
        [
          fixtures.publicMenuProductFixture({ id: 1 }),
          fixtures.publicMenuProductFixture({ id: 1 }),
        ],
      ),
    /Product IDs must be unique/u,
  );
});

test("snapshot rejects orphan Products instead of inventing a Category", () => {
  assert.throws(
    () =>
      mapPublicMenuSnapshot(
        [fixtures.publicMenuCategoryFixture({ id: 1 })],
        [fixtures.publicMenuProductFixture({ categoryId: 99 })],
      ),
    /unknown Category/u,
  );
});

test("contract fixtures support every accepted 0..6+ Category count without cloning", () => {
  for (const count of [0, 1, 2, 3, 4, 5, 6, 9]) {
    const categories = fixtures.publicMenuCategoryCountFixture(count);
    const snapshot = mapPublicMenuSnapshot(categories, []);
    assert.equal(snapshot.categories.length, count);
    assert.equal(new Set(snapshot.categories.map((item) => item.id)).size, count);
  }
});

test("zero Products and a Category with zero Products remain valid data states", () => {
  const snapshot = mapPublicMenuSnapshot(
    fixtures.publicMenuCategoryCountFixture(3),
    [],
  );
  assert.equal(snapshot.categories.length, 3);
  assert.deepEqual(snapshot.products, []);
});

test("long content remains intact through the mapper", () => {
  const { category, product } = fixtures.PUBLIC_MENU_LONG_CONTENT_FIXTURE;
  const snapshot = mapPublicMenuSnapshot([category], [product]);

  assert.equal(snapshot.categories[0].name, category.name);
  assert.equal(snapshot.products[0].name, product.name);
  assert.equal(snapshot.products[0].description, product.description);
  assert.equal(snapshot.products[0].ingredients.length, 8);
});

test("future initial load starts Categories and Products in parallel with no N+1 loop", async () => {
  const calls = [];
  let resolveCategories;
  let resolveProducts;
  const categoriesPromise = new Promise((resolve) => {
    resolveCategories = resolve;
  });
  const productsPromise = new Promise((resolve) => {
    resolveProducts = resolve;
  });

  const loadPromise = loadPublicMenuSnapshot(
    {
      getPublicCategories: async (context) => {
        calls.push(["categories", context]);
        return categoriesPromise;
      },
      getPublicProducts: async (context) => {
        calls.push(["products", context]);
        return productsPromise;
      },
      getPublicProductsByCategory: async () => {
        throw new Error("N+1 endpoint must not be called");
      },
      getPublicProduct: async () => {
        throw new Error("detail endpoint must not be called");
      },
    },
    "en",
  );

  assert.deepEqual(
    calls.map(([name]) => name),
    ["categories", "products"],
  );
  resolveCategories([fixtures.publicMenuCategoryFixture()]);
  resolveProducts([fixtures.publicMenuProductFixture()]);

  const snapshot = await loadPromise;
  assert.equal(snapshot.categories.length, 1);
  assert.equal(snapshot.products.length, 1);
  assert.deepEqual(calls[0][1], { language: "en" });
  assert.deepEqual(calls[1][1], { language: "en" });
});

test("future initial load forwards one AbortSignal to both requests", async () => {
  const controller = new AbortController();
  const contexts = [];
  const api = {
    getPublicCategories: async (context) => {
      contexts.push(context);
      return [];
    },
    getPublicProducts: async (context) => {
      contexts.push(context);
      return [];
    },
    getPublicProductsByCategory: async () => [],
    getPublicProduct: async () => fixtures.publicMenuProductFixture(),
  };

  await loadPublicMenuSnapshot(api, "ar", controller.signal);

  assert.equal(contexts.length, 2);
  assert.equal(contexts[0].signal, controller.signal);
  assert.equal(contexts[1].signal, controller.signal);
  assert.equal(contexts[0].language, "ar");
});

test("future initial load classifies orphan cross-response data as protocol failure", async () => {
  const api = {
    getPublicCategories: async () => [fixtures.publicMenuCategoryFixture({ id: 1 })],
    getPublicProducts: async () => [fixtures.publicMenuProductFixture({ categoryId: 2 })],
    getPublicProductsByCategory: async () => [],
    getPublicProduct: async () => fixtures.publicMenuProductFixture(),
  };

  await assert.rejects(
    () => loadPublicMenuSnapshot(api, "en"),
    (error) => {
      assert.ok(error instanceof ApiRequestError);
      assert.equal(error.details.kind, "protocol");
      assert.equal(error.details.status, 200);
      return true;
    },
  );
});

test("createPublicMenuSnapshot does not mutate caller arrays", () => {
  const categories = [
    fixtures.publicMenuCategoryFixture({ id: 2, sortAt: 2 }),
    fixtures.publicMenuCategoryFixture({ id: 1, sortAt: 1 }),
  ];
  const products = [fixtures.publicMenuProductFixture()];
  const originalCategoryIds = categories.map((item) => item.id);
  const originalProducts = [...products];

  createPublicMenuSnapshot(categories, products);

  assert.deepEqual(categories.map((item) => item.id), originalCategoryIds);
  assert.deepEqual(products, originalProducts);
});
