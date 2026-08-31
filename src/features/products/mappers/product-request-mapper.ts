import {
  createProductCompatibilityName,
  hasValidBackendCompatibilityName,
} from "../../../lib/backend-compat/name-compat";
import type {
  CreateProductRequest,
  CreateProductWithIngredientsRequest,
  ProductBackendSnapshot,
  ProductCreateInput,
  ProductCreateWithIngredientsInput,
  ProductUpdateInput,
  UpdateProductRequest,
} from "../model/product-requests";

export function mapProductCreateRequest(input: ProductCreateInput): CreateProductRequest {
  assertPriceString(input.price);

  return {
    name: input.name,
    nameAr: createProductCompatibilityName(input.name, input.categoryId),
    categoryId: input.categoryId,
    ...(input.description === undefined ? {} : { description: input.description }),
    price: input.price,
    image: input.image,
  };
}

export function mapProductCreateWithIngredientsRequest(
  input: ProductCreateWithIngredientsInput,
): CreateProductWithIngredientsRequest {
  const baseRequest = mapProductCreateRequest(input);

  return {
    ...baseRequest,
    ingredientIds: validateIngredientIds(input.ingredientIds),
  };
}

export function mapProductUpdateRequest(
  input: ProductUpdateInput,
  snapshot: ProductBackendSnapshot,
): UpdateProductRequest {
  assertPriceString(input.price);

  if (input.image !== undefined && typeof input.image !== "string") {
    throw new TypeError("Product image must be a string when provided; null removal is not supported by the contract.");
  }

  const nameAr = hasValidBackendCompatibilityName(snapshot.nameAr)
    ? snapshot.nameAr
    : createProductCompatibilityName(input.name, input.categoryId);

  return {
    name: input.name,
    nameAr,
    categoryId: input.categoryId,
    ...(input.description === undefined ? {} : { description: input.description }),
    ...(typeof snapshot.descriptionAr === "string"
      ? { descriptionAr: snapshot.descriptionAr }
      : {}),
    price: input.price,
    ...(input.image === undefined ? {} : { image: input.image }),
  };
}

function validateIngredientIds(ingredientIds: readonly number[]): readonly number[] {
  if (!Array.isArray(ingredientIds) || ingredientIds.length === 0) {
    throw new TypeError("At least one Ingredient ID is required.");
  }

  const uniqueIds = new Set<number>();
  for (const ingredientId of ingredientIds) {
    if (!Number.isInteger(ingredientId) || ingredientId < 1) {
      throw new TypeError("Ingredient IDs must be positive integers.");
    }

    if (uniqueIds.has(ingredientId)) {
      throw new TypeError("Ingredient IDs must be unique.");
    }

    uniqueIds.add(ingredientId);
  }

  return [...ingredientIds];
}

function assertPriceString(price: string): void {
  if (typeof price !== "string") {
    throw new TypeError("Product price must remain a string.");
  }
}
