import { mapCategoryOrderUpdateRequest } from "../mappers/category-request-mapper";
import type { CategoryListItem } from "../model/category";
import type { CategoryReorderPlan } from "../model/category-reorder";
import type { CategoryApi } from "./category-api";

export interface CategoryReorderOutcome {
  readonly status: "saved" | "failed";
  readonly completedSteps: number;
  readonly totalSteps: number;
  /**
   * Categories whose park write succeeded but whose final write never ran. They
   * are sitting on a temporary order value and the caller must say so.
   */
  readonly parkedCategoryIds: readonly number[];
  readonly error?: unknown;
}

/**
 * Applies a reorder plan.
 *
 * The steps are strictly sequential and deliberately not parallelised: a plan's
 * later writes depend on earlier ones having vacated a value. The first failure
 * stops the run — continuing would pile more writes onto an ordering that is
 * already in an unknown state.
 *
 * This is not atomic and does not claim to be. The outcome reports exactly how
 * far it got and which rows are parked, so the caller can refetch authoritative
 * state and describe the partial result honestly.
 */
export async function applyCategoryReorder(
  api: CategoryApi,
  itemsById: ReadonlyMap<number, CategoryListItem>,
  plan: CategoryReorderPlan,
  signal?: AbortSignal,
): Promise<CategoryReorderOutcome> {
  const parked = new Set<number>();
  let completedSteps = 0;

  for (const step of plan.steps) {
    const item = itemsById.get(step.categoryId);
    if (item === undefined) {
      return {
        status: "failed",
        completedSteps,
        totalSteps: plan.steps.length,
        parkedCategoryIds: [...parked],
        error: new TypeError(`Category ${step.categoryId} is no longer in the loaded list.`),
      };
    }

    try {
      await api.updateCategory(
        step.categoryId,
        mapCategoryOrderUpdateRequest(item, step.sortAt),
        signal,
      );
    } catch (error) {
      return {
        status: "failed",
        completedSteps,
        totalSteps: plan.steps.length,
        parkedCategoryIds: [...parked],
        error,
      };
    }

    completedSteps += 1;
    if (step.phase === "park") {
      parked.add(step.categoryId);
    } else {
      parked.delete(step.categoryId);
    }
  }

  return {
    status: "saved",
    completedSteps,
    totalSteps: plan.steps.length,
    parkedCategoryIds: [...parked],
  };
}
