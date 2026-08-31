import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  appendToast,
  removeToast,
  resolveToastDuration,
  MAX_VISIBLE_TOASTS,
  TOAST_DURATION_MS,
} = require("../../.phase1-test-dist/components/ui/toast-queue.js");

const toast = (id) => ({ id, tone: "success", title: id });

// --- the visible cap ------------------------------------------------------

test("notifications accumulate up to the cap", () => {
  let visible = [];
  for (const id of ["a", "b", "c"]) {
    ({ visible } = appendToast(visible, toast(id)));
  }
  assert.deepEqual(
    visible.map((t) => t.id),
    ["a", "b", "c"],
  );
});

test("past the cap the OLDEST is dropped, so the newest is always visible", () => {
  let visible = [];
  let evicted = [];
  for (const id of ["a", "b", "c", "d", "e"]) {
    ({ visible, evicted } = appendToast(visible, toast(id)));
  }
  assert.equal(visible.length, MAX_VISIBLE_TOASTS);
  assert.deepEqual(
    visible.map((t) => t.id),
    ["c", "d", "e"],
  );
  // The final call pushed exactly one entry out.
  assert.deepEqual(
    evicted.map((t) => t.id),
    ["b"],
  );
});

test("evicted entries are reported so their timers can be cleared", () => {
  const existing = [toast("a"), toast("b"), toast("c")];
  const { visible, evicted } = appendToast(existing, toast("d"));
  assert.deepEqual(evicted.map((t) => t.id), ["a"]);
  assert.deepEqual(visible.map((t) => t.id), ["b", "c", "d"]);
});

test("nothing is evicted while under the cap", () => {
  const { evicted } = appendToast([toast("a")], toast("b"));
  assert.deepEqual(evicted, []);
});

test("appending never mutates the queue it was given", () => {
  const original = [toast("a"), toast("b"), toast("c")];
  appendToast(original, toast("d"));
  assert.deepEqual(original.map((t) => t.id), ["a", "b", "c"]);
});

test("a cap of one keeps only the newest notification", () => {
  let visible = [];
  for (const id of ["a", "b", "c"]) {
    ({ visible } = appendToast(visible, toast(id), 1));
  }
  assert.deepEqual(visible.map((t) => t.id), ["c"]);
});

test("an invalid cap is rejected rather than silently ignored", () => {
  assert.throws(() => appendToast([], toast("a"), 0), /positive integer/u);
  assert.throws(() => appendToast([], toast("a"), -1), /positive integer/u);
  assert.throws(() => appendToast([], toast("a"), 1.5), /positive integer/u);
});

// --- dismissal ------------------------------------------------------------

test("dismissing removes exactly the requested notification", () => {
  const current = [toast("a"), toast("b"), toast("c")];
  assert.deepEqual(removeToast(current, "b").map((t) => t.id), ["a", "c"]);
});

test("dismissing an unknown id is a no-op", () => {
  const current = [toast("a")];
  assert.deepEqual(removeToast(current, "zz").map((t) => t.id), ["a"]);
});

test("dismissing never mutates the queue it was given", () => {
  const current = [toast("a"), toast("b")];
  removeToast(current, "a");
  assert.deepEqual(current.map((t) => t.id), ["a", "b"]);
});

// --- durations ------------------------------------------------------------

test("each tone has its own default lifetime", () => {
  assert.equal(resolveToastDuration("success"), TOAST_DURATION_MS.success);
  assert.equal(resolveToastDuration("info"), TOAST_DURATION_MS.info);
  assert.equal(resolveToastDuration("warning"), TOAST_DURATION_MS.warning);
  assert.equal(resolveToastDuration("error"), TOAST_DURATION_MS.error);
});

test("errors stay on screen longer than successes", () => {
  assert.ok(
    resolveToastDuration("error") > resolveToastDuration("success"),
    "an error must outlive a success confirmation",
  );
});

test("a success confirmation lives between 3.5 and 5 seconds", () => {
  const duration = resolveToastDuration("success");
  assert.ok(duration >= 3500 && duration <= 5000, `got ${duration}ms`);
});

test("an explicit duration overrides the tone default", () => {
  assert.equal(resolveToastDuration("success", 1200), 1200);
});

test("a zero duration is honoured, pinning the notification until dismissed", () => {
  assert.equal(resolveToastDuration("error", 0), 0);
});

test("a nonsensical duration is rejected", () => {
  assert.throws(() => resolveToastDuration("success", -1), /non-negative finite/u);
  assert.throws(() => resolveToastDuration("success", Number.NaN), /non-negative finite/u);
  assert.throws(
    () => resolveToastDuration("success", Number.POSITIVE_INFINITY),
    /non-negative finite/u,
  );
});
