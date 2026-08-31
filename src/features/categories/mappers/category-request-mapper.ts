import {
  createCategoryCompatibilityName,
  hasValidBackendCompatibilityName,
} from "../../../lib/backend-compat/name-compat";
import type {
  CategoryBackendSnapshot,
  CategoryCreateInput,
  CategoryUpdateInput,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from "../model/category-requests";

export function mapCategoryCreateRequest(input: CategoryCreateInput): CreateCategoryRequest {
  return {
    name: input.name,
    nameAr: createCategoryCompatibilityName(input.name),
    ...(input.description === undefined ? {} : { description: input.description }),
    sortAt: input.sortAt,
    ...(input.image === undefined ? {} : { image: input.image }),
  };
}

export function mapCategoryUpdateRequest(
  input: CategoryUpdateInput,
  snapshot: CategoryBackendSnapshot,
): UpdateCategoryRequest {
  const nameAr = hasValidBackendCompatibilityName(snapshot.nameAr)
    ? snapshot.nameAr
    : createCategoryCompatibilityName(input.name);

  if (input.image !== undefined && input.image !== null && typeof input.image !== "string") {
    throw new TypeError("Category image must be a string, null, or omitted.");
  }

  return {
    name: input.name,
    nameAr,
    ...(input.description === undefined ? {} : { description: input.description }),
    ...(typeof snapshot.descriptionAr === "string"
      ? { descriptionAr: snapshot.descriptionAr }
      : {}),
    sortAt: input.sortAt,
    ...(input.image === undefined ? {} : { image: input.image }),
  };
}

/**
 * Builds the request that changes only a Category's position.
 *
 * `UpdateCategoryDto` requires `name`, `nameAr` and `sortAt`, so an order-only
 * write still has to restate identity. Everything else is carried across so
 * moving a row never edits its content:
 *
 * - `nameAr` / `descriptionAr` come from the stored backend snapshot verbatim.
 * - `description` is sent when the row has one and omitted when it is `null`.
 *   The contract documents "omit to preserve" only for `image`, so this is the
 *   one shape that is safe whether the backend treats an omitted `description`
 *   as "preserve" or as "clear".
 * - `image` is omitted, which the contract explicitly documents as preserving
 *   the existing image.
 */
export function mapCategoryOrderUpdateRequest(
  item: {
    readonly name: string;
    readonly description: string | null;
    readonly backendSnapshot: CategoryBackendSnapshot;
  },
  sortAt: number,
): UpdateCategoryRequest {
  if (!Number.isFinite(sortAt)) {
    throw new TypeError("Category order value must be a finite number.");
  }

  const nameAr = hasValidBackendCompatibilityName(item.backendSnapshot.nameAr)
    ? item.backendSnapshot.nameAr
    : createCategoryCompatibilityName(item.name);

  return {
    name: item.name,
    nameAr,
    ...(item.description === null ? {} : { description: item.description }),
    ...(typeof item.backendSnapshot.descriptionAr === "string"
      ? { descriptionAr: item.backendSnapshot.descriptionAr }
      : {}),
    sortAt,
  };
}
