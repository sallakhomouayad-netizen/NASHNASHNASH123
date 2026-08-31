import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  MAX_VISIBLE_ROW_INGREDIENTS,
  summarizeRowIngredients,
} = require("../../.phase1-test-dist/features/products/model/product-ingredient-summary.js");

function ingredients(count) {
  return Array.from({ length: count }, (_unused, index) => ({
    id: index + 1,
    name: `Ingredient ${index + 1}`,
    createdAt: "2026-08-30T00:00:00.000Z",
    updatedAt: "2026-08-30T00:00:00.000Z",
  }));
}

test("a row shows at most two ingredient chips before folding the rest", () => {
  assert.equal(MAX_VISIBLE_ROW_INGREDIENTS, 2);
});

test("no ingredients produces nothing to render and nothing to fold", () => {
  const summary = summarizeRowIngredients([]);

  assert.deepEqual(summary.visible, []);
  assert.deepEqual(summary.hidden, []);
});

test("a short list is shown whole, with no overflow control", () => {
  for (const count of [1, 2]) {
    const summary = summarizeRowIngredients(ingredients(count));

    assert.equal(summary.visible.length, count);
    assert.equal(summary.hidden.length, 0);
  }
});

test("a single leftover ingredient is shown rather than folded behind +1", () => {
  const summary = summarizeRowIngredients(ingredients(3));

  assert.equal(summary.visible.length, 3);
  assert.equal(summary.hidden.length, 0);
});

test("a long list keeps the chip count fixed and folds the remainder", () => {
  const summary = summarizeRowIngredients(ingredients(7));

  assert.deepEqual(
    summary.visible.map((item) => item.name),
    ["Ingredient 1", "Ingredient 2"],
  );
  assert.equal(summary.hidden.length, 5);
  assert.equal(summary.hidden[0].name, "Ingredient 3");
});

test("row cost does not grow with the ingredient count", () => {
  for (const count of [4, 5, 10, 25]) {
    const summary = summarizeRowIngredients(ingredients(count));

    assert.equal(summary.visible.length, MAX_VISIBLE_ROW_INGREDIENTS);
    assert.equal(summary.hidden.length, count - MAX_VISIBLE_ROW_INGREDIENTS);
  }
});

test("every ingredient is either shown or reachable through the overflow", () => {
  for (const count of [0, 1, 2, 3, 4, 12]) {
    const source = ingredients(count);
    const summary = summarizeRowIngredients(source);

    assert.deepEqual([...summary.visible, ...summary.hidden], source);
  }
});

test("order and identity are passed through untouched", () => {
  const source = [
    { id: 9, name: "Yeast", createdAt: "x", updatedAt: "x" },
    { id: 4, name: "Salt", createdAt: "x", updatedAt: "x" },
  ];
  const summary = summarizeRowIngredients(source);

  assert.deepEqual(summary.visible, source);
  assert.equal(summary.visible[0], source[0]);
});

test("a caller-supplied limit is honoured and never goes negative", () => {
  assert.equal(summarizeRowIngredients(ingredients(5), 3).visible.length, 3);
  assert.equal(summarizeRowIngredients(ingredients(5), 3).hidden.length, 2);
  assert.equal(summarizeRowIngredients(ingredients(5), -3).visible.length, 0);
  assert.equal(summarizeRowIngredients(ingredients(5), -3).hidden.length, 5);
});
