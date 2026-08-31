import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const read = (...segments) => readFileSync(join(projectRoot, ...segments), "utf8");

const DATA_LOADING_HOOKS = [
  "src/hooks/use-list-request.ts",
  "src/hooks/use-record-request.ts",
];

/**
 * Regression guard for an unbounded fetch loop.
 *
 * `mapError` only formats a failure for display, so it can never change which
 * data is requested. While it sat in the load effect's dependency array, any
 * caller passing an inline arrow — a new function identity on every render —
 * turned each committed response into another request: an idle Admin page
 * issued roughly a hundred backend requests per second, indefinitely.
 */
test("no data-loading hook effect depends on an error mapper identity", () => {
  for (const hook of DATA_LOADING_HOOKS) {
    const source = read(hook);
    const dependencyArrays = [...source.matchAll(/\}, \[([^\]]*)\]\);/gu)];

    assert.notEqual(
      dependencyArrays.length,
      0,
      `${hook} must declare at least one effect dependency array`,
    );

    for (const [, dependencies] of dependencyArrays) {
      assert.doesNotMatch(
        dependencies,
        /mapError\b/u,
        `${hook} must not re-request when only the error mapper identity changes`,
      );
    }
  }
});

test("data-loading hooks keep the raw failure and map it while rendering", () => {
  for (const hook of DATA_LOADING_HOOKS) {
    const source = read(hook);

    // The load effect stores the cause; the returned copy is produced from the
    // mapper the caller passed on the current render, so it is never stale.
    assert.match(source, /failure: \{ cause: [A-Za-z]+ \}/u, hook);
    assert.match(source, /failure \? mapError\(failure\.cause\) : null/u, hook);
  }
});
