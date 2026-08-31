import type { PaginationMeta } from "../../../lib/api/adapters/pagination";
import type { IngredientListItem } from "../../ingredients/model/ingredient";
import type { ProductBackendSnapshot } from "./product-requests";

/**
 * `price` stays a string for its whole life in the frontend. The backend
 * contract is a decimal string, and round-tripping through a JS number would
 * turn `"12.50"` into `12.5`.
 *
 * `image` is a required non-nullable absolute URL: `CreateProductDto` requires
 * it, so every Product has one.
 */
export interface ProductListItem {
  readonly id: number;
  readonly name: string;
  readonly categoryId: number;
  readonly description: string | null;
  readonly price: string;
  readonly isAvailable: boolean;
  readonly image: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** `GET /admin/products/details` rows additionally carry their Ingredients. */
export interface ProductDetailsListItem extends ProductListItem {
  readonly ingredients: readonly IngredientListItem[];
}

export interface ProductRecord extends ProductListItem {
  /** Backend-only bilingual values, never surfaced in the Admin UI. */
  readonly backendSnapshot: ProductBackendSnapshot;
}

export interface ProductListResult {
  readonly items: readonly ProductListItem[];
  readonly meta: PaginationMeta;
}

export interface ProductDetailsListResult {
  readonly items: readonly ProductDetailsListItem[];
  readonly meta: PaginationMeta;
}

export interface ProductImageUpload {
  readonly path: string;
  readonly url: string;
}
