import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const mapper = require("../../.phase1-test-dist/features/categories/mappers/category-request-mapper.js");

test("Phase 4 create path continues to generate backend-only nameAr without fabricating descriptionAr", () => {
  const result = mapper.mapCategoryCreateRequest({
    name: "Cookies",
    description: "Fresh cookies",
    sortAt: 3,
  });
  assert.equal(result.name, "Cookies");
  assert.equal(typeof result.nameAr, "string");
  assert.equal("descriptionAr" in result, false);
});

test("Phase 4 update preserves valid hidden bilingual snapshot values", () => {
  const result = mapper.mapCategoryUpdateRequest(
    { name: "Cookies", description: "Updated", sortAt: 3 },
    { nameAr: "existing-hidden-name", descriptionAr: "existing-hidden-description" },
  );
  assert.equal(result.nameAr, "existing-hidden-name");
  assert.equal(result.descriptionAr, "existing-hidden-description");
});

test("Category update image omission preserves existing image semantics", () => {
  const result = mapper.mapCategoryUpdateRequest(
    { name: "Cookies", sortAt: 3 },
    { nameAr: "existing-hidden-name" },
  );
  assert.equal("image" in result, false);
});

test("Category update supports explicit image URL replacement and null removal", () => {
  const replaced = mapper.mapCategoryUpdateRequest(
    { name: "Cookies", sortAt: 3, image: "https://api.example.test/new.png" },
    { nameAr: "existing-hidden-name" },
  );
  const removed = mapper.mapCategoryUpdateRequest(
    { name: "Cookies", sortAt: 3, image: null },
    { nameAr: "existing-hidden-name" },
  );
  assert.equal(replaced.image, "https://api.example.test/new.png");
  assert.equal(removed.image, null);
});
