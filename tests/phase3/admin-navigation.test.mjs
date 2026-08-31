import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  ADMIN_NAVIGATION_ITEMS,
  isAdminNavigationItemActive,
} = require("../../.phase1-test-dist/components/shell/admin-navigation.js");

test("admin navigation exposes only the four authorized destinations", () => {
  assert.deepEqual(
    ADMIN_NAVIGATION_ITEMS.map(({ label, href }) => ({ label, href })),
    [
      { label: "Overview", href: "/admin" },
      { label: "Products", href: "/admin/products" },
      { label: "Categories", href: "/admin/categories" },
      { label: "Ingredients", href: "/admin/ingredients" },
    ],
  );
});

test("overview is active only on the exact admin root", () => {
  assert.equal(isAdminNavigationItemActive("/admin", "/admin"), true);
  assert.equal(isAdminNavigationItemActive("/admin/products", "/admin"), false);
});

test("products remains active for deeper product routes", () => {
  assert.equal(isAdminNavigationItemActive("/admin/products", "/admin/products"), true);
  assert.equal(isAdminNavigationItemActive("/admin/products/123", "/admin/products"), true);
  assert.equal(isAdminNavigationItemActive("/admin/products/123/edit", "/admin/products"), true);
});

test("categories and ingredients activate only within their own route trees", () => {
  assert.equal(isAdminNavigationItemActive("/admin/categories", "/admin/categories"), true);
  assert.equal(isAdminNavigationItemActive("/admin/categories/2", "/admin/categories"), true);
  assert.equal(isAdminNavigationItemActive("/admin/ingredients", "/admin/ingredients"), true);
  assert.equal(isAdminNavigationItemActive("/admin/ingredients/2", "/admin/ingredients"), true);
  assert.equal(isAdminNavigationItemActive("/admin/categories", "/admin/ingredients"), false);
});

test("trailing slashes do not break active navigation matching", () => {
  assert.equal(isAdminNavigationItemActive("/admin/products/", "/admin/products"), true);
  assert.equal(isAdminNavigationItemActive("/admin/", "/admin"), true);
});
