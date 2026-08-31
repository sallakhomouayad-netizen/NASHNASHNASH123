import {
  createIngredientCompatibilityName,
  hasValidBackendCompatibilityName,
} from "../../../lib/backend-compat/name-compat";
import type {
  CreateIngredientRequest,
  IngredientBackendSnapshot,
  IngredientInput,
  UpdateIngredientRequest,
} from "../model/ingredient-requests";

export function mapIngredientCreateRequest(input: IngredientInput): CreateIngredientRequest {
  return {
    name: input.name,
    nameAr: createIngredientCompatibilityName(input.name),
  };
}

export function mapIngredientUpdateRequest(
  input: IngredientInput,
  snapshot: IngredientBackendSnapshot,
): UpdateIngredientRequest {
  return {
    name: input.name,
    nameAr: hasValidBackendCompatibilityName(snapshot.nameAr)
      ? snapshot.nameAr
      : createIngredientCompatibilityName(input.name),
  };
}
