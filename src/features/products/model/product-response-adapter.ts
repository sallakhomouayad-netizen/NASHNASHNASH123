import { parsePaginationMeta } from "../../../lib/api/adapters/pagination";
import {
  asRecord,
  readArray,
  readBoolean,
  readDateTime,
  readDecimalString,
  readHttpUrl,
  readNullableString,
  readPositiveSafeInteger,
  readString,
} from "../../../lib/api/adapters/parse";
import { parseIngredientResponse, toIngredientListItem } from "../../ingredients/model/ingredient-response-adapter";
import type {
  ProductDetailsListItem,
  ProductDetailsListResult,
  ProductImageUpload,
  ProductListItem,
  ProductListResult,
  ProductRecord,
} from "./product";

export function parseProductResponse(value: unknown): ProductRecord {
  const record = asRecord(value, "Product response");

  return {
    id: readPositiveSafeInteger(record.id, "Product id"),
    name: readString(record.name, "Product name"),
    categoryId: readPositiveSafeInteger(record.categoryId, "Product categoryId"),
    description: readNullableString(record.description, "Product description"),
    price: readDecimalString(record.price, "Product price"),
    isAvailable: readBoolean(record.isAvailable, "Product availability"),
    image: readHttpUrl(record.image, "Product image"),
    createdAt: readDateTime(record.createdAt, "Product createdAt"),
    updatedAt: readDateTime(record.updatedAt, "Product updatedAt"),
    backendSnapshot: {
      nameAr: readString(record.nameAr, "Product internal name"),
      descriptionAr: readNullableString(
        record.descriptionAr,
        "Product internal description",
      ),
    },
  };
}

export function toProductListItem(product: ProductRecord): ProductListItem {
  return {
    id: product.id,
    name: product.name,
    categoryId: product.categoryId,
    description: product.description,
    price: product.price,
    isAvailable: product.isAvailable,
    image: product.image,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export function parsePaginatedProductsResponse(value: unknown): ProductListResult {
  const record = asRecord(value, "Paginated Products response");

  return {
    items: readArray(record.items, "Paginated Products items").map((item) =>
      toProductListItem(parseProductResponse(item)),
    ),
    meta: parsePaginationMeta(record.meta),
  };
}

export function parseProductDetailsResponse(value: unknown): ProductDetailsListItem {
  const record = asRecord(value, "Product details response");
  const product = parseProductResponse(value);

  return {
    ...toProductListItem(product),
    // The contract exposes `ingredients`; the junction shape
    // `productIngredients` is deliberately not part of the API surface.
    ingredients: readArray(record.ingredients, "Product ingredients").map((item) =>
      toIngredientListItem(parseIngredientResponse(item)),
    ),
  };
}

export function parsePaginatedProductDetailsResponse(
  value: unknown,
): ProductDetailsListResult {
  const record = asRecord(value, "Paginated Product details response");

  return {
    items: readArray(record.items, "Paginated Product details items").map(
      parseProductDetailsResponse,
    ),
    meta: parsePaginationMeta(record.meta),
  };
}

export function parseProductImageUploadResponse(value: unknown): ProductImageUpload {
  const record = asRecord(value, "Product image upload response");

  return {
    path: readString(record.path, "Product image path"),
    // Only the absolute `url` is ever sent back to the API; `path` is retained
    // for diagnostics but never used to build a request.
    url: readHttpUrl(record.url, "Product image URL"),
  };
}
