import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { ApiRequestError, normalizeApiError } = require(
  "../../.phase1-test-dist/lib/api/errors/api-error.js",
);
const { createPublicMenuApi } = require(
  "../../.phase1-test-dist/features/public-menu/api/public-menu-api.js",
);
const {
  createNoStoreFetch,
  createPublicMenuServerApi,
} = require(
  "../../.phase1-test-dist/features/public-menu/api/public-menu-server-api.js",
);
const endpoints = require(
  "../../.phase1-test-dist/features/public-menu/api/public-menu-endpoints.js",
);
const fixtures = require(
  "../../.phase1-test-dist/features/public-menu/fixtures/public-menu-contract-fixtures.js",
);

function recorder(result) {
  const calls = [];
  return {
    calls,
    api: createPublicMenuApi({
      request: async (options) => {
        calls.push(options);
        return typeof result === "function" ? result(options) : result;
      },
    }),
  };
}

test("Public Categories use the unauthenticated endpoint with an explicit locale", async () => {
  const { calls, api } = recorder([fixtures.publicMenuCategoryFixture()]);
  const result = await api.getPublicCategories({ language: "en" });

  assert.equal(result.length, 1);
  assert.equal(calls[0].path, "menu/categories");
  assert.deepEqual(calls[0].headers, { "Accept-Language": "en" });
  assert.equal(calls[0].bearerToken, undefined);
  assert.equal(calls[0].credentials, "omit");
});

test("Public Product list uses search, not the Admin advanced-search q parameter", async () => {
  const { calls, api } = recorder([fixtures.publicMenuProductFixture()]);

  await api.getPublicProducts({ language: "ar", search: "  Chocolate  " });

  assert.equal(calls[0].path, "menu/products");
  assert.deepEqual(calls[0].query, { search: "Chocolate" });
  assert.deepEqual(calls[0].headers, { "Accept-Language": "ar" });
  assert.equal("q" in calls[0].query, false);
});

test("blank Public Product search is omitted instead of serialized", async () => {
  const { calls, api } = recorder([]);

  await api.getPublicProducts({ language: "en", search: "   " });

  assert.equal(calls[0].query, undefined);
});

test("Public Product search enforces the backend 150-character maximum", async () => {
  const { api } = recorder([]);
  await api.getPublicProducts({ language: "en", search: "x".repeat(150) });
  await assert.rejects(
    () => api.getPublicProducts({ language: "en", search: "x".repeat(151) }),
    /must not exceed 150 characters/u,
  );
});

test("Public Product-by-Category validates IDs before composing the endpoint", async () => {
  const { calls, api } = recorder([]);

  await api.getPublicProductsByCategory(7, { language: "en" });
  assert.equal(calls[0].path, "menu/categories/7/products");
  assert.deepEqual(calls[0].headers, { "Accept-Language": "en" });

  await assert.rejects(
    () => api.getPublicProductsByCategory(0, { language: "en" }),
    /positive safe integer/u,
  );
});

test("Public Product-by-ID validates IDs and maps the response", async () => {
  const { calls, api } = recorder(fixtures.publicMenuProductFixture({ id: 9 }));

  const product = await api.getPublicProduct(9, { language: "en" });

  assert.equal(calls[0].path, "menu/products/9");
  assert.deepEqual(calls[0].headers, { "Accept-Language": "en" });
  assert.equal(product.id, 9);
  await assert.rejects(
    () => api.getPublicProduct(1.5, { language: "en" }),
    /positive safe integer/u,
  );
});

test("Public API locale rejects unsupported values instead of inheriting browser language", async () => {
  const { api } = recorder([]);
  await assert.rejects(
    () => api.getPublicCategories({ language: "fr" }),
    /exactly "en" or "ar"/u,
  );
});

test("malformed successful payload becomes a protocol error, not an empty catalogue", async () => {
  const { api } = recorder({ items: [] });

  await assert.rejects(
    () => api.getPublicCategories({ language: "en" }),
    (error) => {
      assert.ok(error instanceof ApiRequestError);
      assert.equal(error.details.kind, "protocol");
      assert.equal(error.details.status, 200);
      return true;
    },
  );
});

test("transport API failures remain API failures and are not reclassified as contract errors", async () => {
  const expected = new ApiRequestError(
    normalizeApiError(503, { message: "Unavailable" }),
  );
  const api = createPublicMenuApi({
    request: async () => {
      throw expected;
    },
  });

  await assert.rejects(
    () => api.getPublicProducts({ language: "en" }),
    (error) => error === expected,
  );
});

test("valid empty arrays remain valid empty data", async () => {
  const { api } = recorder([]);
  assert.deepEqual(await api.getPublicCategories({ language: "en" }), []);
  assert.deepEqual(await api.getPublicProducts({ language: "en" }), []);
});

test("endpoint helpers expose only the four documented Public Menu operations", () => {
  assert.deepEqual(endpoints.PUBLIC_MENU_ENDPOINTS, {
    categories: "menu/categories",
    products: "menu/products",
  });
  assert.equal(endpoints.publicMenuProductsByCategoryPath(2), "menu/categories/2/products");
  assert.equal(endpoints.publicMenuProductPath(3), "menu/products/3");
});

test("no-store fetch wrapper always applies correctness-first cache semantics", async () => {
  const calls = [];
  const wrapped = createNoStoreFetch(async (input, init) => {
    calls.push({ input, init });
    return new Response("{}", {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });

  await wrapped("https://api.example.test/api/menu/categories", {
    cache: "force-cache",
    headers: { Accept: "application/json" },
  });

  assert.equal(calls[0].init.cache, "no-store");
  assert.deepEqual(calls[0].init.headers, { Accept: "application/json" });
});

test("the Public server read is bounded so a silent backend cannot hang a render", async () => {
  // The backend has been observed accepting a connection and returning zero
  // HTTP bytes. Without a deadline the server render would await it forever.
  const wrapped = createNoStoreFetch(
    (_input, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => {
          reject(init.signal.reason);
        });
      }),
    15,
  );

  await assert.rejects(
    wrapped("https://api.example.test/api/menu/categories", {}),
    (error) => error.name === "TimeoutError",
  );
});

test("a caller's own abort still wins over the deadline", async () => {
  const controller = new AbortController();
  const wrapped = createNoStoreFetch(
    (_input, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => {
          reject(init.signal.reason);
        });
      }),
    60_000,
  );

  const pending = wrapped("https://api.example.test/api/menu/products", {
    signal: controller.signal,
  });
  controller.abort(new Error("caller aborted"));

  await assert.rejects(pending, /caller aborted/u);
});

test("server-oriented client calls the configured backend directly without auth credentials", async () => {
  const calls = [];
  const api = createPublicMenuServerApi({
    baseUrl: "https://api.example.test/api",
    fetchImpl: async (input, init) => {
      calls.push({ input: String(input), init });
      return new Response(JSON.stringify([fixtures.publicMenuCategoryFixture()]), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });

  await api.getPublicCategories({ language: "en" });

  assert.equal(calls[0].input, "https://api.example.test/api/menu/categories");
  assert.equal(calls[0].init.cache, "no-store");
  assert.equal(calls[0].init.credentials, "omit");
  const headers = new Headers(calls[0].init.headers);
  assert.equal(headers.get("Accept-Language"), "en");
  assert.equal(headers.has("Authorization"), false);
});

test("server-oriented client rejects missing or contract-invalid API bases", () => {
  assert.throws(
    () => createPublicMenuServerApi({ baseUrl: undefined }),
    /API base URL is missing or invalid/u,
  );
  assert.throws(
    () => createPublicMenuServerApi({ baseUrl: "https://api.example.test/apis" }),
    /API base URL is missing or invalid/u,
  );
  assert.throws(
    () => createPublicMenuServerApi({ baseUrl: "/api" }),
    /must be an absolute HTTP\(S\) URL/u,
  );
});
