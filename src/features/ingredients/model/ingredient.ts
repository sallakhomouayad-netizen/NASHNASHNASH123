import type { PaginationMeta } from "../../../lib/api/adapters/pagination";
import type { IngredientBackendSnapshot } from "./ingredient-requests";

/**
 * `IngredientResponseDto` exposes exactly `id`, `name`, `nameAr`, `createdAt`
 * and `updatedAt`. There is no description and no image in the contract.
 */
export interface IngredientListItem {
  readonly id: number;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface IngredientRecord extends IngredientListItem {
  /** Backend-only bilingual values, kept out of the Admin UI entirely. */
  readonly backendSnapshot: IngredientBackendSnapshot;
}

export interface IngredientListResult {
  readonly items: readonly IngredientListItem[];
  readonly meta: PaginationMeta;
}
