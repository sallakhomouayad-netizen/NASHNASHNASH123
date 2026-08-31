import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  isSafeInternalPath,
  resolveSafeReturnTo,
} = require("../../.phase1-test-dist/lib/auth/redirect/safe-return-to.js");

test("safe internal return paths are accepted and structurally normalized", () => {
  assert.equal(resolveSafeReturnTo("/admin"), "/admin");
  assert.equal(resolveSafeReturnTo("/admin/products?page=2#row-1"), "/admin/products?page=2#row-1");
  assert.equal(resolveSafeReturnTo("/admin/catalog/../products"), "/admin/products");
});

test("absolute and protocol-relative redirect targets are rejected", () => {
  for (const value of [
    "https://evil.example/x",
    "http://evil.example/x",
    "//evil.example/x",
  ]) {
    assert.equal(resolveSafeReturnTo(value), "/admin", value);
  }
});

test("javascript and data redirect schemes are rejected", () => {
  for (const value of ["javascript:alert(1)", "data:text/html,hello"]) {
    assert.equal(resolveSafeReturnTo(value), "/admin", value);
  }
});

test("raw and encoded backslash redirect bypasses are rejected", () => {
  for (const value of [
    "/\\evil.example/x",
    "/%5cevil.example/x",
    "/%255cevil.example/x",
  ]) {
    assert.equal(resolveSafeReturnTo(value), "/admin", value);
  }
});

test("encoded protocol-relative bypasses are rejected after decoding", () => {
  for (const value of ["/%2f%2fevil.example/x", "/%252f%252fevil.example/x"]) {
    assert.equal(resolveSafeReturnTo(value), "/admin", value);
  }
});

test("dot-segment normalization cannot produce a protocol-relative-looking path", () => {
  for (const value of ["/admin/../%2e%2e//evil.example/x", "/%2e%2e//evil.example/x"]) {
    assert.equal(resolveSafeReturnTo(value), "/admin", value);
  }
});

test("deeply nested encoded redirect delimiters are rejected rather than partially decoded", () => {
  assert.equal(isSafeInternalPath("/%252525252525252f%252525252525252fevil.example"), false);
});

test("malformed percent encoding is rejected", () => {
  assert.equal(resolveSafeReturnTo("/admin/%E0%A4%A"), "/admin");
});

test("unsafe fallback values are rejected rather than becoming an open redirect", () => {
  assert.throws(
    () => resolveSafeReturnTo("/admin", "https://evil.example/x"),
    /fallback redirect path/u,
  );
});

test("validator exposes the same internal-only security rule", () => {
  assert.equal(isSafeInternalPath("/admin/products"), true);
  assert.equal(isSafeInternalPath("//evil.example"), false);
  assert.equal(isSafeInternalPath("/\\evil.example"), false);
});
