import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const compat = require("../../.phase1-test-dist/lib/backend-compat/name-compat.js");

test("compatibility output is deterministic", () => {
  assert.equal(
    compat.createCategoryCompatibilityName("Chocolate Cakes"),
    compat.createCategoryCompatibilityName("Chocolate Cakes"),
  );
});

test("entity type changes the deterministic suffix", () => {
  assert.notEqual(
    compat.createCategoryCompatibilityName("Chocolate"),
    compat.createIngredientCompatibilityName("Chocolate"),
  );
});

test("Product category ID participates in the seed", () => {
  assert.notEqual(
    compat.createProductCompatibilityName("Chocolate", 1),
    compat.createProductCompatibilityName("Chocolate", 2),
  );
});

test("normalization collapses whitespace and normalizes Unicode", () => {
  const composed = "Caf\u00e9   Cake";
  const decomposed = "  Cafe\u0301 Cake  ";
  assert.equal(
    compat.createCategoryCompatibilityName(composed),
    compat.createCategoryCompatibilityName(decomposed),
  );
});

test("a 115-code-unit fragment produces an exactly 150-code-unit compatibility value", () => {
  const value = compat.createCategoryCompatibilityName("A".repeat(115));
  assert.equal(value.length, 150);
});

test("generated compatibility name is bounded to 150 UTF-16 code units", () => {
  const value = compat.createCategoryCompatibilityName("A".repeat(1000));
  assert.ok(value.length <= compat.BACKEND_NAME_MAX_LENGTH);
  assert.match(value, /^Abd AL Rahman - /u);
});

test("long names that share a truncated prefix retain different suffixes", () => {
  const prefix = "A".repeat(300);
  assert.notEqual(
    compat.createCategoryCompatibilityName(`${prefix}X`),
    compat.createCategoryCompatibilityName(`${prefix}Y`),
  );
});

test("empty and whitespace-only names fail predictably", () => {
  assert.throws(() => compat.createCategoryCompatibilityName(""), /must not be empty/u);
  assert.throws(() => compat.createIngredientCompatibilityName("   "), /must not be empty/u);
});

test("Product category IDs must be positive integers", () => {
  assert.throws(() => compat.createProductCompatibilityName("Cake", 0), /positive integer/u);
  assert.throws(() => compat.createProductCompatibilityName("Cake", 1.5), /positive integer/u);
});

test("Unicode truncation never leaves a dangling high surrogate", () => {
  const value = compat.createCategoryCompatibilityName(`${"A".repeat(114)}😀${"B".repeat(200)}`);
  const fragment = value.split(" - ")[1];
  const last = fragment.charCodeAt(fragment.length - 1);
  assert.ok(!(last >= 0xd800 && last <= 0xdbff));
  assert.ok(value.length <= 150);
});
