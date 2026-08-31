import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const image = require("../../.phase1-test-dist/features/categories/model/category-image.js");
const productImage = require("../../.phase1-test-dist/features/products/model/product-image.js");
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const source = (path) => readFileSync(join(root, path), "utf8");

test("Category chooser accepts SVG MIME and advertises .svg while preserving existing formats", () => {
  for (const type of ["image/jpeg", "image/png", "image/webp", "image/svg+xml"]) {
    assert.equal(
      image.validateCategoryImageCandidate({ type, size: image.CATEGORY_IMAGE_MAX_BYTES - 1 }),
      undefined,
    );
  }
  assert.match(image.CATEGORY_IMAGE_ACCEPT, /image\/svg\+xml/u);
  assert.match(image.CATEGORY_IMAGE_ACCEPT, /\.svg/u);
});

test("Category SVG keeps the strict 15 MB ceiling and MIME validation", () => {
  assert.match(
    image.validateCategoryImageCandidate({ type: "image/svg+xml", size: image.CATEGORY_IMAGE_MAX_BYTES }),
    /smaller than 15 MB/u,
  );
  assert.match(
    image.validateCategoryImageCandidate({ type: "application/xml", size: 1024 }),
    /JPEG, PNG, WEBP, or SVG/u,
  );
});

test("Product image validation remains unchanged and does not accept SVG", () => {
  assert.doesNotMatch(productImage.PRODUCT_IMAGE_ACCEPT, /svg/u);
  assert.match(
    productImage.validateProductImageCandidate({ type: "image/svg+xml", size: 1024 }),
    /JPEG, PNG, or WEBP/u,
  );
});

test("Category SVG continues through the existing multipart image endpoint", () => {
  const api = source("src/features/categories/api/category-api.ts");
  assert.match(api, /body\.append\("image", file\)/u);
  assert.match(api, /path: "admin\/categories\/images"/u);
  assert.doesNotMatch(api, /svg[^\n]*endpoint|categories\/svg/u);
});

test("Category rendering consumes managed image URLs without raw SVG DOM injection", () => {
  const adminImage = source("src/features/categories/ui/category-image.tsx");
  const publicIcon = source("src/components/icons/CategoryIcon.tsx");
  for (const file of [adminImage, publicIcon]) {
    assert.doesNotMatch(file, /dangerouslySetInnerHTML/u);
    assert.doesNotMatch(file, /DOMParser|innerHTML\s*=/u);
  }
  assert.match(publicIcon, /loader=\{passthroughImageLoader\}/u);
  assert.match(publicIcon, /onError=/u);
});

test("current OpenAPI still documents Category upload as JPEG PNG WEBP only", () => {
  const openapi = source("docs/e-menu-openapi.json");
  assert.match(openapi, /JPEG, PNG or WEBP image strictly smaller than 15 MB\./u);
});
