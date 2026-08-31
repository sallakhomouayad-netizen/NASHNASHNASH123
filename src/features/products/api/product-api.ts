import {
  assertPaginationValue,
  assertResourceId,
  assertSearchLength,
  MAX_BACKEND_PAGE_SIZE,
} from "../../../lib/list/list-query-state";
import type { AuthenticatedHttpTransport } from "../../../lib/auth/session/authenticated-transport";
import type { IngredientListItem } from "../../ingredients/model/ingredient";
import { parseIngredientArrayResponse } from "../../ingredients/model/ingredient-response-adapter";
import type {
  ProductDetailsListItem,
  ProductDetailsListResult,
  ProductImageUpload,
  ProductListResult,
  ProductRecord,
} from "../model/product";
import {
  parsePaginatedProductDetailsResponse,
  parsePaginatedProductsResponse,
  parseProductDetailsResponse,
  parseProductImageUploadResponse,
  parseProductResponse,
} from "../model/product-response-adapter";
import type {
  CreateProductRequest,
  CreateProductWithIngredientsRequest,
  UpdateProductRequest,
} from "../model/product-requests";

export interface ProductListQuery {
  readonly page: number;
  readonly pageSize: number;
  readonly search?: string;
  readonly signal?: AbortSignal;
}

export interface ProductAdvancedSearchQuery {
  readonly page: number;
  readonly pageSize: number;
  /** Required by the contract — advanced search has no "list everything" mode. */
  readonly q: string;
  readonly signal?: AbortSignal;
}

/**
 * The restrictive and aggregate operations are separate methods on purpose.
 * §13 of the Product integration note forbids collapsing them into something
 * like `deleteProduct(id, cascade)`, because destructive intent must stay
 * explicit at every call site.
 */
export interface ProductApi {
  listProducts(query: ProductListQuery): Promise<ProductListResult>;
  listProductDetails(query: ProductListQuery): Promise<ProductDetailsListResult>;
  advancedSearchProducts(query: ProductAdvancedSearchQuery): Promise<ProductListResult>;
  getProduct(id: number, signal?: AbortSignal): Promise<ProductRecord>;
  createProduct(
    request: CreateProductRequest,
    signal?: AbortSignal,
  ): Promise<ProductRecord>;
  createProductWithIngredients(
    request: CreateProductWithIngredientsRequest,
    signal?: AbortSignal,
  ): Promise<ProductDetailsListItem>;
  updateProduct(
    id: number,
    request: UpdateProductRequest,
    signal?: AbortSignal,
  ): Promise<ProductRecord>;
  setProductAvailability(
    id: number,
    isAvailable: boolean,
    signal?: AbortSignal,
  ): Promise<ProductRecord>;
  deleteProduct(id: number, signal?: AbortSignal): Promise<void>;
  deleteProductWithIngredients(id: number, signal?: AbortSignal): Promise<void>;
  listProductIngredients(
    productId: number,
    signal?: AbortSignal,
  ): Promise<readonly IngredientListItem[]>;
  assignProductIngredient(
    productId: number,
    ingredientId: number,
    signal?: AbortSignal,
  ): Promise<void>;
  unassignProductIngredient(
    productId: number,
    ingredientId: number,
    signal?: AbortSignal,
  ): Promise<void>;
  uploadProductImage(file: File, signal?: AbortSignal): Promise<ProductImageUpload>;
}

export function createProductApi(transport: AuthenticatedHttpTransport): ProductApi {
  function paginationQuery(query: ProductListQuery) {
    const search = assertSearchLength(query.search?.trim(), "Product search");
    return {
      page: assertPaginationValue(query.page, "Product page", 1, Number.MAX_SAFE_INTEGER),
      pageSize: assertPaginationValue(
        query.pageSize,
        "Product pageSize",
        1,
        MAX_BACKEND_PAGE_SIZE,
      ),
      ...(search ? { search } : {}),
    };
  }

  return {
    async listProducts(query) {
      // `Accept-Language` is deliberately not sent: the contract does not
      // declare it here, and §3 of the integration note says not to add it.
      const payload = await transport.request<unknown>({
        path: "admin/products",
        query: paginationQuery(query),
        signal: query.signal,
      });
      return parsePaginatedProductsResponse(payload);
    },

    async listProductDetails(query) {
      const payload = await transport.request<unknown>({
        path: "admin/products/details",
        query: paginationQuery(query),
        signal: query.signal,
      });
      return parsePaginatedProductDetailsResponse(payload);
    },

    async advancedSearchProducts(query) {
      const q = query.q.trim();
      if (q.length === 0) {
        throw new TypeError("Advanced Product search requires a non-empty query.");
      }
      assertSearchLength(q, "Advanced Product search query");

      const payload = await transport.request<unknown>({
        path: "admin/products/search/advanced",
        query: {
          page: assertPaginationValue(
            query.page,
            "Product page",
            1,
            Number.MAX_SAFE_INTEGER,
          ),
          pageSize: assertPaginationValue(
            query.pageSize,
            "Product pageSize",
            1,
            MAX_BACKEND_PAGE_SIZE,
          ),
          q,
        },
        signal: query.signal,
      });
      return parsePaginatedProductsResponse(payload);
    },

    async getProduct(id, signal) {
      const payload = await transport.request<unknown>({
        path: `admin/products/${assertResourceId(id, "Product ID")}`,
        signal,
      });
      return parseProductResponse(payload);
    },

    async createProduct(request, signal) {
      const payload = await transport.request<unknown, CreateProductRequest>({
        path: "admin/products",
        method: "POST",
        body: request,
        signal,
      });
      return parseProductResponse(payload);
    },

    async createProductWithIngredients(request, signal) {
      const payload = await transport.request<
        unknown,
        CreateProductWithIngredientsRequest
      >({
        path: "admin/products/with-ingredients",
        method: "POST",
        body: request,
        signal,
      });
      return parseProductDetailsResponse(payload);
    },

    async updateProduct(id, request, signal) {
      const payload = await transport.request<unknown, UpdateProductRequest>({
        path: `admin/products/${assertResourceId(id, "Product ID")}`,
        method: "PUT",
        body: request,
        signal,
      });
      return parseProductResponse(payload);
    },

    async setProductAvailability(id, isAvailable, signal) {
      if (typeof isAvailable !== "boolean") {
        throw new TypeError("Product availability must be a boolean.");
      }

      const payload = await transport.request<unknown, { isAvailable: boolean }>({
        path: `admin/products/${assertResourceId(id, "Product ID")}/availability`,
        method: "PATCH",
        body: { isAvailable },
        signal,
      });
      return parseProductResponse(payload);
    },

    /** Restrictive: `409 PRODUCT_HAS_ASSIGNED_INGREDIENTS` when assignments exist. */
    async deleteProduct(id, signal) {
      await transport.request<never>({
        path: `admin/products/${assertResourceId(id, "Product ID")}`,
        method: "DELETE",
        responseType: "none",
        signal,
      });
    },

    /** Aggregate: removes assignments and the Product atomically. No body. */
    async deleteProductWithIngredients(id, signal) {
      await transport.request<never>({
        path: `admin/products/${assertResourceId(id, "Product ID")}/with-ingredients`,
        method: "DELETE",
        responseType: "none",
        signal,
      });
    },

    async listProductIngredients(productId, signal) {
      const payload = await transport.request<unknown>({
        path: `admin/products/${assertResourceId(productId, "Product ID")}/ingredients`,
        signal,
      });
      return parseIngredientArrayResponse(payload);
    },

    async assignProductIngredient(productId, ingredientId, signal) {
      await transport.request<unknown>({
        path: `admin/products/${assertResourceId(productId, "Product ID")}/ingredients/${assertResourceId(ingredientId, "Ingredient ID")}`,
        method: "POST",
        signal,
      });
    },

    async unassignProductIngredient(productId, ingredientId, signal) {
      await transport.request<never>({
        path: `admin/products/${assertResourceId(productId, "Product ID")}/ingredients/${assertResourceId(ingredientId, "Ingredient ID")}`,
        method: "DELETE",
        responseType: "none",
        signal,
      });
    },

    async uploadProductImage(file, signal) {
      const body = new FormData();
      body.append("image", file);

      const payload = await transport.request<unknown, FormData>({
        path: "admin/products/images",
        method: "POST",
        body,
        signal,
      });
      return parseProductImageUploadResponse(payload);
    },
  };
}
