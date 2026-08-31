import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const {
  PUBLIC_MENU_API_CONFIGURATION_ERROR,
  resolvePublicMenuApiBaseUrl,
} = require(
  "../../.phase1-test-dist/features/public-menu/api/public-menu-runtime-config.js",
);
const {
  createPublicMenuPresentation,
} = require(
  "../../.phase1-test-dist/features/public-menu/presentation/public-menu-presentation.js",
);
const {
  formatPublicMenuPrice,
} = require(
  "../../.phase1-test-dist/features/public-menu/presentation/format-public-menu-price.js",
);
const {
  normalizePublicMenuQuery,
  searchPublicMenuProducts,
} = require(
  "../../.phase1-test-dist/features/public-menu/presentation/search-public-menu.js",
);
const {
  canRotateCategoryFan,
  getCategoryFanSlot,
  getCircularCategoryOffset,
  getNextCategoryIndex,
} = require(
  "../../.phase1-test-dist/features/public-menu/presentation/category-fan.js",
);
const {
  resolveKnownCategoryArtwork,
} = require(
  "../../.phase1-test-dist/features/public-menu/presentation/category-artwork.js",
);
const {
  createPublicMenuJsonLd,
  serializePublicMenuJsonLd,
} = require(
  "../../.phase1-test-dist/features/public-menu/presentation/menu-json-ld.js",
);

function category(overrides = {}) {
  return {
    id: 10,
    name: "Croissants",
    description: "Laminated morning bakes",
    sortAt: 1,
    image: "https://media.example.test/categories/croissants.webp",
    ...overrides,
  };
}

function product(overrides = {}) {
  return {
    id: 100,
    categoryId: 10,
    name: "Almond Croissant",
    description: "Flaky pastry with almond cream",
    price: "12000.50",
    image: "https://media.example.test/products/almond-croissant.webp",
    ingredients: [{ id: 1, name: "Almond" }, { id: 2, name: "Butter" }],
    ...overrides,
  };
}

test("server API configuration prefers API_BASE_URL", () => {
  assert.equal(
    resolvePublicMenuApiBaseUrl({
      API_BASE_URL: "  https://server.example.test/api  ",
      NEXT_PUBLIC_API_BASE_URL: "https://public.example.test/api",
    }),
    "https://server.example.test/api",
  );
});

test("server API configuration falls back to NEXT_PUBLIC_API_BASE_URL", () => {
  assert.equal(
    resolvePublicMenuApiBaseUrl({
      API_BASE_URL: "  ",
      NEXT_PUBLIC_API_BASE_URL: " https://public.example.test/api ",
    }),
    "https://public.example.test/api",
  );
});

test("missing server API configuration fails with safe copy", () => {
  assert.throws(
    () => resolvePublicMenuApiBaseUrl({}),
    new RegExp(PUBLIC_MENU_API_CONFIGURATION_ERROR.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "u"),
  );
});

test("presentation preserves numeric identity, exact price text and Ingredient IDs", () => {
  const result = createPublicMenuPresentation({
    categories: [category()],
    products: [product()],
  });

  assert.equal(result.initialCategoryId, 10);
  assert.equal(typeof result.categories[0].id, "number");
  assert.equal(typeof result.products[0].id, "number");
  assert.equal(result.products[0].price, "12000.50");
  assert.deepEqual(result.products[0].ingredients, [
    { id: 1, name: "Almond" },
    { id: 2, name: "Butter" },
  ]);
});

test("empty presentation has no magic initial Category identity", () => {
  assert.equal(
    createPublicMenuPresentation({ categories: [], products: [] }).initialCategoryId,
    null,
  );
});

test("decimal-string price formatting groups integer digits and preserves scale", () => {
  assert.equal(formatPublicMenuPrice("12000"), "12,000 S.P");
  assert.equal(formatPublicMenuPrice("12000.5"), "12,000.5 S.P");
  assert.equal(formatPublicMenuPrice("12000.50"), "12,000.50 S.P");
  assert.equal(formatPublicMenuPrice("0"), "0 S.P");
});

test("price formatting rejects numeric and malformed values instead of coercing", () => {
  for (const value of [12000, "12e3", "12.345", "-1", "1,000", ""]) {
    assert.throws(() => formatPublicMenuPrice(value), /decimal text/u);
  }
});

test("local Search remains case-insensitive and all-token", () => {
  const categories = [category()];
  const products = [product()];
  assert.deepEqual(
    searchPublicMenuProducts(products, categories, "ALMOND croissant").map(
      (item) => item.id,
    ),
    [100],
  );
  assert.deepEqual(searchPublicMenuProducts(products, categories, "almond missing"), []);
});

test("local Search covers Category and Ingredient names", () => {
  const categories = [category({ name: "Morning Viennoiserie" })];
  const products = [product()];
  assert.equal(searchPublicMenuProducts(products, categories, "viennoiserie").length, 1);
  assert.equal(searchPublicMenuProducts(products, categories, "butter").length, 1);
});

test("local Search handles null Product descriptions without invented text", () => {
  const products = [product({ description: null })];
  assert.equal(searchPublicMenuProducts(products, [category()], "almond").length, 1);
  assert.equal(searchPublicMenuProducts(products, [category()], "null").length, 0);
  assert.equal(normalizePublicMenuQuery("  ALMOND  "), "almond");
});

test("Category fan is disabled for zero and one real Category", () => {
  assert.equal(canRotateCategoryFan(0), false);
  assert.equal(canRotateCategoryFan(1), false);
  assert.equal(getNextCategoryIndex(0, 1, 1), 0);
});

for (const count of [0, 1, 2, 3, 4, 5, 7]) {
  test(`Category fan renders ${count} real Categories without cloning`, () => {
    const visibleSlots = Array.from({ length: count }, (_, index) =>
      getCategoryFanSlot(getCircularCategoryOffset(index, 0, count)),
    ).filter((slot) => slot < 3);

    assert.equal(visibleSlots.length, Math.min(count, 5));
    assert.equal(canRotateCategoryFan(count), count > 1);
  });
}

test("Category fan keeps five visible positions and parks the rest", () => {
  const total = 7;
  const slots = Array.from({ length: total }, (_, index) =>
    getCategoryFanSlot(getCircularCategoryOffset(index, 0, total)),
  );
  assert.equal(slots.filter((slot) => slot < 3).length, 5);
  assert.equal(slots.filter((slot) => slot === 3).length, 2);
});

test("Category fan navigation remains circular for arbitrary counts", () => {
  assert.equal(getNextCategoryIndex(0, -1, 6), 5);
  assert.equal(getNextCategoryIndex(5, 1, 6), 0);
  assert.equal(getNextCategoryIndex(2, 1, 4), 3);
});

test("known Category names resolve local art only as visual fallback", () => {
  assert.equal(resolveKnownCategoryArtwork("Croissants"), "croissant");
  assert.equal(resolveKnownCategoryArtwork("ICE-CREAM"), "ice-cream");
  assert.equal(resolveKnownCategoryArtwork("Iced Tea"), "ice-tea");
});

test("arbitrary Category names use the generic branded artwork fallback", () => {
  assert.equal(resolveKnownCategoryArtwork("Chef Specials"), null);
});

test("dynamic JSON-LD uses exact backend price text and application SYP currency", () => {
  const data = createPublicMenuJsonLd([category()], [product()]);
  const item = data.hasMenuSection[0].hasMenuItem[0];
  assert.equal(item.offers.price, "12000.50");
  assert.equal(item.offers.priceCurrency, "SYP");
});

test("dynamic JSON-LD omits nullable descriptions instead of inventing copy", () => {
  const data = createPublicMenuJsonLd(
    [category({ description: null })],
    [product({ description: null })],
  );
  assert.equal("description" in data.hasMenuSection[0], false);
  assert.equal("description" in data.hasMenuSection[0].hasMenuItem[0], false);
});

test("dynamic JSON-LD serialization escapes less-than characters", () => {
  const data = createPublicMenuJsonLd(
    [category({ name: "</script><category" })],
    [product({ name: "</script><product" })],
  );
  const serialized = serializePublicMenuJsonLd(data);
  assert.doesNotMatch(serialized, /<\/script>/u);
  assert.match(serialized, /\\u003c\/script>/u);
});
