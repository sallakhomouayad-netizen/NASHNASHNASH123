/**
 * The backend has **no** atomic "update Product with Ingredients" operation.
 * Atomicity exists only for `POST /admin/products/with-ingredients` and
 * `DELETE /admin/products/{id}/with-ingredients`.
 *
 * Editing a Product's Ingredients therefore means computing a minimal diff and
 * applying it through the single-assignment endpoints. The result is reported
 * honestly: a partial failure is never presented as a complete save.
 */
export interface IngredientAssignmentDiff {
  readonly toAssign: readonly number[];
  readonly toUnassign: readonly number[];
}

export function diffIngredientAssignments(
  current: readonly number[],
  desired: readonly number[],
): IngredientAssignmentDiff {
  const currentSet = new Set(current);
  const desiredSet = new Set(desired);

  return {
    // Sorted so the request order is deterministic and testable.
    toAssign: [...desiredSet].filter((id) => !currentSet.has(id)).sort(compareIds),
    toUnassign: [...currentSet].filter((id) => !desiredSet.has(id)).sort(compareIds),
  };
}

export function isEmptyAssignmentDiff(diff: IngredientAssignmentDiff): boolean {
  return diff.toAssign.length === 0 && diff.toUnassign.length === 0;
}

/**
 * `ingredientIds` for the aggregate create endpoint: required, at least one
 * entry, integers >= 1, and unique. Duplicates are a documented
 * `VALIDATION_FAILED`, so they are removed before the request rather than sent.
 */
export function toUniqueIngredientIds(ids: readonly number[]): readonly number[] {
  const unique = new Set<number>();

  for (const id of ids) {
    if (!Number.isInteger(id) || id < 1) {
      throw new TypeError("Ingredient IDs must be positive integers.");
    }
    unique.add(id);
  }

  return [...unique].sort(compareIds);
}

function compareIds(left: number, right: number): number {
  return left - right;
}
