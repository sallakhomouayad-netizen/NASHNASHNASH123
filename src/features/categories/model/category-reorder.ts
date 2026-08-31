/**
 * Category ordering against the real backend contract.
 *
 * WHAT THE BACKEND ACTUALLY OFFERS
 * --------------------------------
 * There is no bulk reorder endpoint. The OpenAPI document exposes exactly one
 * way to change a Category's position: `PUT /api/admin/categories/{id}` with an
 * `UpdateCategoryDto`, whose required fields are `name`, `nameAr` and `sortAt`.
 * `sortAt` is declared `type: number` with no `minimum` and no `maximum`.
 *
 * Crucially, the documented `ApiErrorCode` enum contains
 * **`CATEGORY_SORT_ALREADY_EXISTS`**. So `sortAt` is a *unique* column: two
 * Categories may not hold the same value, even briefly.
 *
 * Consequences this module is built around:
 *
 * 1. Reordering is N separate requests. It is **not atomic**, and nothing here
 *    pretends otherwise — a partial failure is reported as a partial failure.
 * 2. Because a PUT requires `name` and `nameAr`, a reorder write must carry the
 *    row's existing values through verbatim, or it would silently overwrite the
 *    Arabic name while "just" changing an order value.
 *
 * WHY A "PARK" STEP IS UNAVOIDABLE
 * --------------------------------
 * Reordering a list is a *permutation*: the set of occupied `sortAt` values
 * before and after is identical. Because the values are unique, there is
 * provably no ordering of writes that avoids a collision — the first write must
 * land on a value another row still holds, which is exactly
 * `CATEGORY_SORT_ALREADY_EXISTS`. Unwinding a cycle therefore requires first
 * moving one of its rows to a value outside the occupied set. That is forced by
 * the contract, not a guess about undocumented behaviour.
 *
 * The plan still keeps its assumptions as small as possible:
 *
 * - **Final values are never invented.** The existing `sortAt` multiset is
 *   reassigned in ascending order to the new row order, so every value written
 *   as a final position is one the backend already stores today. Rows the admin
 *   did not move are not written at all.
 * - **Park values are the smallest positive integers that are neither occupied
 *   nor the target of a pending write**, so a park can never collide with a
 *   later step, and a park is only emitted for a cycle that needs one.
 *
 * If a park value were ever rejected, the first park write fails, the run stops,
 * authoritative state is re-read, and the partial outcome is reported. Nothing
 * is left silently corrupted.
 */

export interface CategoryOrderRow {
  readonly id: number;
  readonly sortAt: number;
}

export type ReorderPhase = "park" | "final";

export interface CategoryReorderStep {
  readonly categoryId: number;
  readonly sortAt: number;
  /**
   * `park` moves a row out of the way to break a cycle; the same row gets a
   * later `final` step. `final` writes the row's intended position.
   */
  readonly phase: ReorderPhase;
}

export interface CategoryReorderPlan {
  readonly steps: readonly CategoryReorderStep[];
  /** Rows whose stored `sortAt` actually changes. */
  readonly changedCategoryIds: readonly number[];
}

/** Moves one entry within an ordered id list, returning a new list. */
export function moveOrderEntry(
  ids: readonly number[],
  fromIndex: number,
  toIndex: number,
): readonly number[] {
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= ids.length ||
    toIndex >= ids.length ||
    fromIndex === toIndex
  ) {
    return ids;
  }

  const next = [...ids];
  const [moved] = next.splice(fromIndex, 1);
  if (moved === undefined) {
    return ids;
  }
  next.splice(toIndex, 0, moved);
  return next;
}

export function isSameOrder(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

/**
 * Builds the write plan that turns the server's current order into `desiredIds`.
 *
 * Throws when `desiredIds` is not a permutation of `rows`, because persisting a
 * partial or invented set of ids would corrupt ordering.
 */
export function planCategoryReorder(
  rows: readonly CategoryOrderRow[],
  desiredIds: readonly number[],
): CategoryReorderPlan {
  assertPermutation(rows, desiredIds);

  // Final positions reuse the values the backend already stores, assigned in
  // ascending order to the new row order. No new value is invented, and rows
  // that did not move keep the exact value they have.
  const ascendingValues = rows.map((row) => row.sortAt).sort((a, b) => a - b);
  const targetById = new Map<number, number>();
  desiredIds.forEach((id, index) => {
    targetById.set(id, ascendingValues[index] as number);
  });

  const currentById = new Map(rows.map((row) => [row.id, row.sortAt]));
  const changedCategoryIds = rows
    .filter((row) => targetById.get(row.id) !== row.sortAt)
    .map((row) => row.id);

  if (changedCategoryIds.length === 0) {
    return { steps: [], changedCategoryIds: [] };
  }

  // Live occupancy, updated as the plan is simulated.
  const holderByValue = new Map<number, number>();
  for (const row of rows) {
    holderByValue.set(row.sortAt, row.id);
  }

  const targetValues = new Set(targetById.values());
  const usedParkValues = new Set<number>();
  const steps: CategoryReorderStep[] = [];
  const pending = new Set(changedCategoryIds);

  const write = (categoryId: number, value: number, phase: ReorderPhase) => {
    const previous = currentById.get(categoryId);
    if (previous !== undefined && holderByValue.get(previous) === categoryId) {
      holderByValue.delete(previous);
    }
    holderByValue.set(value, categoryId);
    currentById.set(categoryId, value);
    steps.push({ categoryId, sortAt: value, phase });
  };

  while (pending.size > 0) {
    let progressed = false;

    for (const categoryId of [...pending]) {
      const target = targetById.get(categoryId) as number;
      const holder = holderByValue.get(target);
      if (holder === undefined || holder === categoryId) {
        write(categoryId, target, "final");
        pending.delete(categoryId);
        progressed = true;
      }
    }

    if (progressed) {
      continue;
    }

    // Every remaining row wants a value another remaining row still holds — a
    // cycle. Park exactly one of them so the cycle can unwind.
    const [cycleMember] = pending;
    if (cycleMember === undefined) {
      break;
    }
    const parkValue = choosePark(holderByValue, targetValues, usedParkValues);
    usedParkValues.add(parkValue);
    write(cycleMember, parkValue, "park");
  }

  return { steps, changedCategoryIds };
}

/**
 * The smallest positive integer that is not currently occupied, not the target
 * of a pending write, and not already used as a park value. Choosing from gaps
 * first means a sparse ordering never needs a value above its current maximum.
 */
function choosePark(
  holderByValue: ReadonlyMap<number, number>,
  targetValues: ReadonlySet<number>,
  usedParkValues: ReadonlySet<number>,
): number {
  let candidate = 1;
  while (
    holderByValue.has(candidate) ||
    targetValues.has(candidate) ||
    usedParkValues.has(candidate)
  ) {
    candidate += 1;
  }
  return candidate;
}

function assertPermutation(
  rows: readonly CategoryOrderRow[],
  desiredIds: readonly number[],
): void {
  if (rows.length !== desiredIds.length) {
    throw new TypeError("The requested Category order must cover every Category exactly once.");
  }

  const known = new Set(rows.map((row) => row.id));
  const seen = new Set<number>();

  for (const id of desiredIds) {
    if (!known.has(id)) {
      throw new TypeError(`The requested Category order references unknown Category ${id}.`);
    }
    if (seen.has(id)) {
      throw new TypeError(`The requested Category order repeats Category ${id}.`);
    }
    seen.add(id);
  }
}

/**
 * Describes where a failed reorder stopped. Used verbatim in the UI so a
 * partially applied, non-atomic reorder is never presented as a success.
 */
export function describeReorderFailure(input: {
  readonly completedSteps: number;
  readonly totalSteps: number;
  readonly parkedCategoryNames: readonly string[];
  readonly reason: string;
}): string {
  const progress =
    input.completedSteps === 0
      ? "No order changes were saved."
      : `${input.completedSteps} of ${input.totalSteps} order changes were saved before it stopped.`;

  const parked =
    input.parkedCategoryNames.length > 0
      ? ` ${formatList(input.parkedCategoryNames)} ${
          input.parkedCategoryNames.length === 1 ? "is" : "are"
        } still on a temporary order value — save the order again to finish moving ${
          input.parkedCategoryNames.length === 1 ? "it" : "them"
        }.`
      : "";

  return `${input.reason} ${progress}${parked} The list below has been reloaded from the server.`;
}

function formatList(values: readonly string[]): string {
  const quoted = values.map((value) => `"${value}"`);
  if (quoted.length <= 1) {
    return quoted[0] ?? "";
  }
  const last = quoted.pop() as string;
  return `${quoted.join(", ")} and ${last}`;
}
