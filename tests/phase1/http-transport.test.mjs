import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createHttpTransport } = require("../../.phase1-test-dist/lib/api/transport/http-transport.js");
const { ApiRequestError } = require("../../.phase1-test-dist/lib/api/errors/api-error.js");

function createRecorder(responseFactory) {
  const calls = [];
  const fetchImpl = async (input, init) => {
    calls.push({ input, init });
    return responseFactory(input, init);
  };
  return { calls, fetchImpl };
}

test("transport joins URL, serializes query, and parses JSON response", async () => {
  const recorder = createRecorder(() => new Response(JSON.stringify({ id: 1 }), {
    status: 200,
    headers: { "content-type": "application/json" },
  }));
  const transport = createHttpTransport({ baseUrl: "https://api.example.test/api" }, recorder.fetchImpl);
  const result = await transport.request({ path: "/admin/products", query: { page: 1, search: "Cake" } });
  assert.deepEqual(result, { id: 1 });
  assert.equal(recorder.calls[0].input, "https://api.example.test/api/admin/products?page=1&search=Cake");
});

test("204 response returns undefined without JSON parsing", async () => {
  const recorder = createRecorder(() => new Response(null, { status: 204 }));
  const transport = createHttpTransport({ baseUrl: "/api" }, recorder.fetchImpl);
  assert.equal(await transport.request({ path: "admin/products/1", method: "DELETE" }), undefined);
});

test("non-2xx response is normalized", async () => {
  const recorder = createRecorder(() => new Response(JSON.stringify({
    statusCode: 409,
    code: "PRODUCT_HAS_ASSIGNED_INGREDIENTS",
    message: "Conflict",
  }), {
    status: 409,
    headers: { "content-type": "application/json" },
  }));
  const transport = createHttpTransport({ baseUrl: "/api" }, recorder.fetchImpl);

  await assert.rejects(
    transport.request({ path: "admin/products/1", method: "DELETE" }),
    (error) => error instanceof ApiRequestError && error.details.code === "PRODUCT_HAS_ASSIGNED_INGREDIENTS",
  );
});

test("malformed non-JSON failure produces safe normalized fallback", async () => {
  const recorder = createRecorder(() => new Response("<html>proxy failure</html>", {
    status: 502,
    headers: { "content-type": "text/html" },
  }));
  const transport = createHttpTransport({ baseUrl: "/api" }, recorder.fetchImpl);

  await assert.rejects(
    transport.request({ path: "health" }),
    (error) => error instanceof ApiRequestError && error.details.message === "The API request failed.",
  );
});

test("AbortSignal, credentials, and bearer token are forwarded", async () => {
  const recorder = createRecorder(() => new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "content-type": "application/json" },
  }));
  const controller = new AbortController();
  const transport = createHttpTransport({ baseUrl: "/api" }, recorder.fetchImpl);

  await transport.request({
    path: "health",
    bearerToken: "token-value",
    credentials: "include",
    signal: controller.signal,
  });

  const init = recorder.calls[0].init;
  const headers = new Headers(init.headers);
  assert.equal(init.credentials, "include");
  assert.equal(init.signal, controller.signal);
  assert.equal(headers.get("authorization"), "Bearer token-value");
});

test("Accept-Language is not global but can be supplied explicitly", async () => {
  const recorder = createRecorder(() => new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "content-type": "application/json" },
  }));
  const transport = createHttpTransport({ baseUrl: "/api" }, recorder.fetchImpl);

  await transport.request({ path: "admin/products" });
  await transport.request({ path: "admin/categories", headers: { "Accept-Language": "en" } });

  assert.equal(new Headers(recorder.calls[0].init.headers).has("accept-language"), false);
  assert.equal(new Headers(recorder.calls[1].init.headers).get("accept-language"), "en");
});

test("JSON body is serialized and gets content type", async () => {
  const recorder = createRecorder(() => new Response(JSON.stringify({ ok: true }), {
    status: 201,
    headers: { "content-type": "application/json" },
  }));
  const transport = createHttpTransport({ baseUrl: "/api" }, recorder.fetchImpl);
  await transport.request({ path: "admin/products", method: "POST", body: { name: "Cake" } });

  const init = recorder.calls[0].init;
  const headers = new Headers(init.headers);
  assert.equal(headers.get("content-type"), "application/json");
  assert.equal(init.body, JSON.stringify({ name: "Cake" }));
});

test("FormData is forwarded without manually setting multipart content type", async () => {
  const recorder = createRecorder(() => new Response(JSON.stringify({ url: "https://api.example.test/uploads/a.jpg" }), {
    status: 201,
    headers: { "content-type": "application/json" },
  }));
  const transport = createHttpTransport({ baseUrl: "/api" }, recorder.fetchImpl);
  const form = new FormData();
  form.set("image", new Blob(["x"], { type: "image/png" }), "x.png");

  await transport.request({ path: "admin/products/images", method: "POST", body: form });
  const init = recorder.calls[0].init;
  const headers = new Headers(init.headers);
  assert.equal(init.body, form);
  assert.equal(headers.has("content-type"), false);
});

test("401 is returned as an error after exactly one fetch with no automatic refresh", async () => {
  const recorder = createRecorder(() => new Response(JSON.stringify({
    statusCode: 401,
    code: "ACCESS_TOKEN_INVALID_OR_EXPIRED",
    message: "Unauthorized",
  }), {
    status: 401,
    headers: { "content-type": "application/json" },
  }));
  const transport = createHttpTransport({ baseUrl: "/api" }, recorder.fetchImpl);

  await assert.rejects(transport.request({ path: "admin/products" }), ApiRequestError);
  assert.equal(recorder.calls.length, 1);
});
