import {
  asRecord,
  readArray,
  readDateTime,
  readPositiveSafeInteger,
  readString,
} from "../../../lib/api/adapters/parse";
import { parsePaginationMeta } from "../../../lib/api/adapters/pagination";
import type {
  IngredientListItem,
  IngredientListResult,
  IngredientRecord,
} from "./ingredient";

export function parseIngredientResponse(value: unknown): IngredientRecord {
  const record = asRecord(value, "Ingredient response");

  return {
    id: readPositiveSafeInteger(record.id, "Ingredient id"),
    name: readString(record.name, "Ingredient name"),
    createdAt: readDateTime(record.createdAt, "Ingredient createdAt"),
    updatedAt: readDateTime(record.updatedAt, "Ingredient updatedAt"),
    backendSnapshot: {
      nameAr: readString(record.nameAr, "Ingredient internal name"),
    },
  };
}

export function toIngredientListItem(ingredient: IngredientRecord): IngredientListItem {
  return {
    id: ingredient.id,
    name: ingredient.name,
    createdAt: ingredient.createdAt,
    updatedAt: ingredient.updatedAt,
  };
}

export function parsePaginatedIngredientsResponse(value: unknown): IngredientListResult {
  const record = asRecord(value, "Paginated Ingredients response");

  return {
    items: readArray(record.items, "Paginated Ingredients items").map((item) =>
      toIngredientListItem(parseIngredientResponse(item)),
    ),
    meta: parsePaginationMeta(record.meta),
  };
}

/**
 * `GET /admin/products/{productId}/ingredients` returns a bare array rather than
 * the paginated envelope every other list endpoint uses.
 */
export function parseIngredientArrayResponse(
  value: unknown,
): readonly IngredientListItem[] {
  return readArray(value, "Ingredient list").map((item) =>
    toIngredientListItem(parseIngredientResponse(item)),
  );
}
