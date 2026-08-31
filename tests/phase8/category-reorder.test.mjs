import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  moveOrderEntry,
  isSameOrder,
  planCategoryReorder,
  describeReorderFailure,
} = require("../../.phase1-test-dist/features/categories/model/category-reorder.js");
const {
  applyCategoryReorder,
} = require("../../.phase1-test-dist/features/categories/api/category-reorder.js");
const {
  mapCategoryOrderUpdateRequest,
} = require("../../.phase1-test-dist/features/categories/mappers/category-request-mapper.js");

const rows = (...pairs) => pairs.map(([id, sortAt]) => ({ id, sortAt }));
const contiguous = (count) =>
  Array.from({ length: count }, (_, index) => ({ id: index + 1, sortAt: index + 1 }));

/**
 * Replays a plan against the starting state and asserts the property that makes
 * the plan safe: no write ever lands on a `sortAt` another Category still holds.
 * Returns the final id order, sorted by the resulting `sortAt`.
 */
function simulate(startRows, plan) {
  const current = new Map(startRows.map((row) => [row.id, row.sortAt]));

  for (const step of plan.steps) {
    for (const [otherId, value] of current) {
      if (otherId !== step.categoryId && value === step.sortAt) {
        assert.fail(
          `step ${JSON.stringify(step)} collides with Category ${otherId} which still holds ${value}`,
        );
      }
    }
    current.set(step.categoryId, step.sortAt);
  }

  return [...current.entries()]
    .sort((a, b) => a[1] - b[1])
    .map(([id]) => id);
}

// --- Draft helpers -------------------------------------------------------

test("moveOrderEntry moves the first row to last", () => {
  assert.deepEqual(moveOrderEntry([1, 2, 3, 4], 0, 3), [2, 3, 4, 1]);
});

test("moveOrderEntry moves the last row to first", () => {
  assert.deepEqual(moveOrderEntry([1, 2, 3, 4], 3, 0), [4, 1, 2, 3]);
});

test("moveOrderEntry moves a middle row to another middle position", () => {
  assert.deepEqual(moveOrderEntry([1, 2, 3, 4, 5], 3, 1), [1, 4, 2, 3, 5]);
  assert.deepEqual(moveOrderEntry([1, 2, 3, 4, 5], 1, 3), [1, 3, 4, 2, 5]);
});

test("moveOrderEntry returns the same list for a no-op or out-of-range move", () => {
  const original = [1, 2, 3];
  assert.equal(moveOrderEntry(original, 1, 1), original);
  assert.equal(moveOrderEntry(original, -1, 2), original);
  assert.equal(moveOrderEntry(original, 0, 3), original);
  assert.equal(moveOrderEntry(original, 1.5, 2), original);
});

test("moveOrderEntry never mutates the input", () => {
  const original = [1, 2, 3, 4];
  moveOrderEntry(original, 0, 3);
  assert.deepEqual(original, [1, 2, 3, 4]);
});

test("isSameOrder detects dirty and clean drafts", () => {
  assert.equal(isSameOrder([1, 2, 3], [1, 2, 3]), true);
  assert.equal(isSameOrder([1, 2, 3], [1, 3, 2]), false);
  assert.equal(isSameOrder([1, 2, 3], [1, 2]), false);
  assert.equal(isSameOrder([], []), true);
});

test("resetting a draft to the server order clears the dirty flag", () => {
  const server = [1, 2, 3, 4];
  const draft = moveOrderEntry(server, 3, 0);
  assert.equal(isSameOrder(server, draft), false);
  assert.equal(isSameOrder(server, server), true);
});

// --- Planning ------------------------------------------------------------

test("an unchanged order plans no writes at all", () => {
  const plan = planCategoryReorder(contiguous(5), [1, 2, 3, 4, 5]);
  assert.deepEqual(plan.steps, []);
  assert.deepEqual(plan.changedCategoryIds, []);
});

test("a plan reuses the stored sortAt values and invents no final value", () => {
  const start = rows([10, 1], [20, 5], [30, 9]);
  const plan = planCategoryReorder(start, [30, 10, 20]);
  const finals = plan.steps.filter((step) => step.phase === "final");

  for (const step of finals) {
    assert.ok(
      [1, 5, 9].includes(step.sortAt),
      `final value ${step.sortAt} is not one the backend already stores`,
    );
  }
  assert.deepEqual(simulate(start, plan), [30, 10, 20]);
});

test("moving the last row to first produces the requested order without collisions", () => {
  const start = contiguous(4);
  const plan = planCategoryReorder(start, [4, 1, 2, 3]);
  assert.deepEqual(simulate(start, plan), [4, 1, 2, 3]);
});

test("moving the first row to last produces the requested order without collisions", () => {
  const start = contiguous(4);
  const plan = planCategoryReorder(start, [2, 3, 4, 1]);
  assert.deepEqual(simulate(start, plan), [2, 3, 4, 1]);
});

test("a middle-to-middle move touches only the rows that actually shift", () => {
  const start = contiguous(6);
  // 4 moves up to position 2; 2 and 3 shift down by one. 1, 5 and 6 stay put.
  const plan = planCategoryReorder(start, [1, 4, 2, 3, 5, 6]);
  assert.deepEqual([...plan.changedCategoryIds].sort((a, b) => a - b), [2, 3, 4]);
  assert.deepEqual(simulate(start, plan), [1, 4, 2, 3, 5, 6]);
});

test("a contiguous order needs a park step, because a permutation cannot avoid one", () => {
  const plan = planCategoryReorder(contiguous(4), [4, 1, 2, 3]);
  const parks = plan.steps.filter((step) => step.phase === "park");
  assert.equal(parks.length, 1, "exactly one park breaks a single cycle");
  // The park value is outside the occupied set {1,2,3,4}.
  assert.ok(parks[0].sortAt > 4, `park value ${parks[0].sortAt} must be unoccupied`);
});

test("a sparse order parks in an existing gap instead of going above the maximum", () => {
  const start = rows([1, 10], [2, 20], [3, 30]);
  const plan = planCategoryReorder(start, [3, 1, 2]);
  const parks = plan.steps.filter((step) => step.phase === "park");
  assert.equal(parks.length, 1);
  assert.ok(
    parks[0].sortAt < 10,
    `park value ${parks[0].sortAt} should reuse a gap below the minimum stored value`,
  );
  assert.deepEqual(simulate(start, plan), [3, 1, 2]);
});

test("every park is followed by a final write for the same Category", () => {
  const start = contiguous(6);
  const plan = planCategoryReorder(start, [6, 5, 4, 3, 2, 1]);
  const parked = plan.steps.filter((step) => step.phase === "park").map((s) => s.categoryId);

  for (const categoryId of parked) {
    const parkIndex = plan.steps.findIndex(
      (step) => step.categoryId === categoryId && step.phase === "park",
    );
    const finalIndex = plan.steps.findIndex(
      (step, index) =>
        index > parkIndex && step.categoryId === categoryId && step.phase === "final",
    );
    assert.ok(finalIndex > parkIndex, `Category ${categoryId} was parked but never placed`);
  }

  assert.deepEqual(simulate(start, plan), [6, 5, 4, 3, 2, 1]);
});

test("every permutation of six rows plans a collision-free path to the target", () => {
  const start = contiguous(6);
  const ids = [1, 2, 3, 4, 5, 6];
  let checked = 0;

  const permute = (prefix, rest) => {
    if (rest.length === 0) {
      const plan = planCategoryReorder(start, prefix);
      assert.deepEqual(simulate(start, plan), prefix);
      checked += 1;
      return;
    }
    for (let index = 0; index < rest.length; index += 1) {
      permute(
        [...prefix, rest[index]],
        [...rest.slice(0, index), ...rest.slice(index + 1)],
      );
    }
  };

  permute([], ids);
  assert.equal(checked, 720);
});

test("planning refuses an order that is not a permutation of the loaded rows", () => {
  const start = contiguous(3);
  assert.throws(() => planCategoryReorder(start, [1, 2]), /every Category exactly once/u);
  assert.throws(() => planCategoryReorder(start, [1, 2, 99]), /unknown Category 99/u);
  assert.throws(() => planCategoryReorder(start, [1, 2, 2]), /repeats Category 2/u);
});

// --- Order-only update mapping ------------------------------------------

test("an order-only update preserves the stored bilingual values verbatim", () => {
  const request = mapCategoryOrderUpdateRequest(
    {
      name: "Cookies",
      description: "Soft-baked cookies",
      backendSnapshot: { nameAr: "كوكيز", descriptionAr: "كوكيز طازج" },
    },
    3,
  );

  assert.deepEqual(request, {
    name: "Cookies",
    nameAr: "كوكيز",
    description: "Soft-baked cookies",
    descriptionAr: "كوكيز طازج",
    sortAt: 3,
  });
  // Omitted, which the contract documents as preserving the existing image.
  assert.equal("image" in request, false);
});

test("an order-only update omits a null description rather than sending null", () => {
  const request = mapCategoryOrderUpdateRequest(
    { name: "Drinks", description: null, backendSnapshot: { nameAr: "مشروبات" } },
    1,
  );
  assert.equal("description" in request, false);
  assert.equal("descriptionAr" in request, false);
});

test("an order-only update regenerates nameAr only when the backend has none", () => {
  const request = mapCategoryOrderUpdateRequest(
    { name: "Cakes", description: null, backendSnapshot: { nameAr: "   " } },
    2,
  );
  assert.ok(request.nameAr.trim().length > 0);
  assert.notEqual(request.nameAr, "   ");
});

test("an order-only update rejects a non-finite order value", () => {
  assert.throws(
    () =>
      mapCategoryOrderUpdateRequest(
        { name: "X", description: null, backendSnapshot: {} },
        Number.NaN,
      ),
    /finite number/u,
  );
});

// --- Persistence and failure behaviour ----------------------------------

function fakeApi(behaviour = () => undefined) {
  const calls = [];
  return {
    calls,
    api: {
      async updateCategory(id, request) {
        calls.push({ id, sortAt: request.sortAt });
        const outcome = behaviour(calls.length, id);
        if (outcome instanceof Error) {
          throw outcome;
        }
        return { id, ...request };
      },
    },
  };
}

const itemsFor = (startRows) =>
  new Map(
    startRows.map((row) => [
      row.id,
      {
        id: row.id,
        name: `Category ${row.id}`,
        description: null,
        sortAt: row.sortAt,
        image: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        backendSnapshot: { nameAr: `ar-${row.id}`, descriptionAr: null },
      },
    ]),
  );

test("a successful reorder issues exactly the planned writes in planned order", async () => {
  const start = contiguous(4);
  const plan = planCategoryReorder(start, [4, 1, 2, 3]);
  const { api, calls } = fakeApi();

  const outcome = await applyCategoryReorder(api, itemsFor(start), plan);

  assert.equal(outcome.status, "saved");
  assert.equal(outcome.completedSteps, plan.steps.length);
  assert.deepEqual(outcome.parkedCategoryIds, []);
  assert.deepEqual(
    calls,
    plan.steps.map((step) => ({ id: step.categoryId, sortAt: step.sortAt })),
  );
});

test("a mid-run failure stops immediately instead of piling on more writes", async () => {
  const start = contiguous(5);
  const plan = planCategoryReorder(start, [5, 4, 3, 2, 1]);
  const { api, calls } = fakeApi((callIndex) =>
    callIndex === 2 ? new Error("backend rejected sortAt") : undefined,
  );

  const outcome = await applyCategoryReorder(api, itemsFor(start), plan);

  assert.equal(outcome.status, "failed");
  assert.equal(outcome.completedSteps, 1);
  assert.equal(calls.length, 2, "the failing call is attempted, nothing after it is");
  assert.ok(outcome.error instanceof Error);
});

test("a failure right after a park reports that Category as parked", async () => {
  const start = contiguous(4);
  const plan = planCategoryReorder(start, [4, 1, 2, 3]);
  assert.equal(plan.steps[0].phase, "park");

  // Succeed on the park, fail on the very next write.
  const { api } = fakeApi((callIndex) =>
    callIndex === 2 ? new Error("nope") : undefined,
  );
  const outcome = await applyCategoryReorder(api, itemsFor(start), plan);

  assert.equal(outcome.status, "failed");
  assert.deepEqual(outcome.parkedCategoryIds, [plan.steps[0].categoryId]);
});

test("a Category that vanished from the loaded list fails before any write for it", async () => {
  const start = contiguous(3);
  const plan = planCategoryReorder(start, [3, 1, 2]);
  const incomplete = itemsFor(start);
  incomplete.delete(plan.steps[0].categoryId);
  const { api, calls } = fakeApi();

  const outcome = await applyCategoryReorder(api, incomplete, plan);

  assert.equal(outcome.status, "failed");
  assert.equal(calls.length, 0);
  assert.match(String(outcome.error), /no longer in the loaded list/u);
});

test("an empty plan is a no-op save, not a spurious request", async () => {
  const start = contiguous(3);
  const plan = planCategoryReorder(start, [1, 2, 3]);
  const { api, calls } = fakeApi();

  const outcome = await applyCategoryReorder(api, itemsFor(start), plan);

  assert.equal(outcome.status, "saved");
  assert.equal(calls.length, 0);
});

test("the failure message never claims a partial reorder succeeded", () => {
  const message = describeReorderFailure({
    completedSteps: 2,
    totalSteps: 5,
    parkedCategoryNames: ["Cookies"],
    reason: "The order could not be saved.",
  });

  assert.match(message, /2 of 5 order changes were saved/u);
  assert.match(message, /"Cookies" is still on a temporary order value/u);
  assert.match(message, /reloaded from the server/u);
  assert.doesNotMatch(message, /success/iu);
});

test("the failure message reports plainly when nothing was saved", () => {
  const message = describeReorderFailure({
    completedSteps: 0,
    totalSteps: 3,
    parkedCategoryNames: [],
    reason: "The order could not be saved.",
  });

  assert.match(message, /No order changes were saved\./u);
  assert.doesNotMatch(message, /temporary order value/u);
});

test("multiple parked Categories are listed readably", () => {
  const message = describeReorderFailure({
    completedSteps: 3,
    totalSteps: 8,
    parkedCategoryNames: ["Cookies", "Cakes", "Drinks"],
    reason: "The order could not be saved.",
  });

  assert.match(message, /"Cookies", "Cakes" and "Drinks" are still on a temporary/u);
});
