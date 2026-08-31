import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const config = require("../../.phase1-test-dist/lib/api/config/api-config.js");
const query = require("../../.phase1-test-dist/lib/api/transport/query.js");

test("API base URL normalizes trailing slashes without inventing a fallback", () => {
  assert.equal(config.normalizeApiBaseUrl("https://api.example.test/api///"), "https://api.example.test/api");
  assert.equal(config.normalizeApiBaseUrl("/api///"), "/api");
  assert.equal(config.normalizeApiBaseUrl("/api//v1///"), "/api/v1");
  assert.throws(() => config.normalizeApiBaseUrl(undefined), /missing or invalid/u);
});

test("API base URL rejects credentials, query/hash, and protocol-relative values", () => {
  assert.throws(() => config.normalizeApiBaseUrl("https://user:secret@api.example.test/api"), /invalid/u);
  assert.throws(() => config.normalizeApiBaseUrl("https://api.example.test/api?x=1"), /invalid/u);
  assert.throws(() => config.normalizeApiBaseUrl("//api.example.test/api"), /invalid/u);
});

test("endpoint joining prevents duplicate slashes and absolute endpoint escape", () => {
  assert.equal(config.joinApiUrl("https://api.example.test/api/", "/admin/products"), "https://api.example.test/api/admin/products");
  assert.equal(config.joinApiUrl("/", "/admin/products"), "/admin/products");
  assert.equal(config.joinApiUrl("/api", "/admin/products"), "/api/admin/products");
  assert.throws(() => config.joinApiUrl("/api", "https://evil.example.test/x"), /relative/u);
  assert.throws(() => config.joinApiUrl("/api", "//evil.example.test/x"), /relative/u);
  assert.throws(() => config.joinApiUrl("/api", "admin/products?page=2"), /query string/u);
  assert.throws(() => config.joinApiUrl("/api", "admin/products#details"), /query string or fragment/u);
});

test("absolute API base rejects normalized parent traversal outside its configured path", () => {
  for (const endpoint of [
    "../admin/products",
    "/../admin/products",
    "../../admin/products",
    "../../",
    "%2e%2e/admin/products",
    "/%2e%2e/admin/products",
    "%2E%2E/admin/products",
  ]) {
    assert.throws(
      () => config.joinApiUrl("https://api.example.test/api", endpoint),
      /remain within/u,
      endpoint,
    );
  }
});

test("root-relative API base rejects normalized parent traversal outside its configured path", () => {
  for (const endpoint of [
    "../admin/products",
    "/../admin/products",
    "../../admin/products",
    "../../",
    "%2e%2e/admin/products",
    "/%2e%2e/admin/products",
    "%2E%2E/admin/products",
  ]) {
    assert.throws(() => config.joinApiUrl("/api", endpoint), /remain within/u, endpoint);
  }
});

test("backslash endpoint forms are rejected before URL-path ambiguity can occur", () => {
  for (const endpoint of ["..\\admin\\products", "..%5cadmin/products", "..%5Cadmin/products"]) {
    assert.throws(() => config.joinApiUrl("https://api.example.test/api", endpoint), /backslashes/u, endpoint);
    assert.throws(() => config.joinApiUrl("/api", endpoint), /backslashes/u, endpoint);
  }
});

test("normalized endpoint paths that remain contained are accepted", () => {
  assert.equal(
    config.joinApiUrl("https://api.example.test/api", "./admin/products"),
    "https://api.example.test/api/admin/products",
  );
  assert.equal(
    config.joinApiUrl("https://api.example.test/api", "admin/catalog/../products"),
    "https://api.example.test/api/admin/products",
  );
  assert.equal(config.joinApiUrl("/api", "./admin/products"), "/api/admin/products");
  assert.equal(config.joinApiUrl("/api", "admin/catalog/../products"), "/api/admin/products");
});

test("endpoint resolving to the configured API base itself remains contained", () => {
  assert.equal(config.joinApiUrl("https://api.example.test/api", "."), "https://api.example.test/api");
  assert.equal(config.joinApiUrl("/api", "."), "/api");
});

test("query serialization supports required primitives and URL encoding", () => {
  const value = query.serializeQuery({ page: 2, pageSize: 20, search: "Chocolate cake", active: true });
  assert.equal(value, "page=2&pageSize=20&search=Chocolate+cake&active=true");
});

test("null and undefined query values are intentionally omitted", () => {
  assert.equal(query.serializeQuery({ search: undefined, q: null, page: 1 }), "page=1");
});

test("query serialization rejects non-finite numbers and unexpected objects", () => {
  assert.throws(() => query.serializeQuery({ page: Number.NaN }), /finite number/u);
  assert.throws(() => query.serializeQuery({ bad: { nested: true } }), /must be a string/u);
});

const backendConfig = require("../../.phase1-test-dist/lib/api/config/backend-api-config.js");

test("E-Menu backend config requires the exact /api contract base path", () => {
  assert.deepEqual(
    backendConfig.createBackendApiConfig("https://backend.example.test/api/"),
    { baseUrl: "https://backend.example.test/api" },
  );
  assert.deepEqual(backendConfig.createBackendApiConfig("/api"), { baseUrl: "/api" });

  for (const invalid of [
    "https://backend.example.test/apis",
    "https://backend.example.test/api/v2",
    "https://backend.example.test/",
    "/apis",
  ]) {
    assert.throws(
      () => backendConfig.createBackendApiConfig(invalid),
      /missing or invalid/u,
      invalid,
    );
  }
});
