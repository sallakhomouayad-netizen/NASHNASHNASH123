import {
  assertPaginationValue,
  assertResourceId,
  assertSearchLength,
  MAX_BACKEND_PAGE_SIZE,
} from "../../../lib/list/list-query-state";
import type { AuthenticatedHttpTransport } from "../../../lib/auth/session/authenticated-transport";
import type { IngredientListResult, IngredientRecord } from "../model/ingredient";
import {
  parseIngredientResponse,
  parsePaginatedIngredientsResponse,
} from "../model/ingredient-response-adapter";
import type {
  CreateIngredientRequest,
  UpdateIngredientRequest,
} from "../model/ingredient-requests";

export interface IngredientListQuery {
  readonly page: number;
  readonly pageSize: number;
  readonly search?: string;
  readonly signal?: AbortSignal;
}

export interface IngredientApi {
  listIngredients(query: IngredientListQuery): Promise<IngredientListResult>;
  getIngredient(id: number, signal?: AbortSignal): Promise<IngredientRecord>;
  createIngredient(
    request: CreateIngredientRequest,
    signal?: AbortSignal,
  ): Promise<IngredientRecord>;
  updateIngredient(
    id: number,
    request: UpdateIngredientRequest,
    signal?: AbortSignal,
  ): Promise<IngredientRecord>;
  deleteIngredient(id: number, signal?: AbortSignal): Promise<void>;
}

export function createIngredientApi(
  transport: AuthenticatedHttpTransport,
): IngredientApi {
  return {
    async listIngredients(query) {
      const page = assertPaginationValue(
        query.page,
        "Ingredient page",
        1,
        Number.MAX_SAFE_INTEGER,
      );
      const pageSize = assertPaginationValue(
        query.pageSize,
        "Ingredient pageSize",
        1,
        MAX_BACKEND_PAGE_SIZE,
      );
      const search = assertSearchLength(query.search?.trim(), "Ingredient search");

      const payload = await transport.request<unknown>({
        path: "admin/ingredients",
        query: { page, pageSize, ...(search ? { search } : {}) },
        // `Accept-Language` is declared *required* on this endpoint by the
        // contract. The Admin UI is English-only, so it is always `en`.
        headers: { "Accept-Language": "en" },
        signal: query.signal,
      });

      return parsePaginatedIngredientsResponse(payload);
    },

    async getIngredient(id, signal) {
      const payload = await transport.request<unknown>({
        path: `admin/ingredients/${assertResourceId(id, "Ingredient ID")}`,
        signal,
      });
      return parseIngredientResponse(payload);
    },

    async createIngredient(request, signal) {
      const payload = await transport.request<unknown, CreateIngredientRequest>({
        path: "admin/ingredients",
        method: "POST",
        body: request,
        signal,
      });
      return parseIngredientResponse(payload);
    },

    async updateIngredient(id, request, signal) {
      const payload = await transport.request<unknown, UpdateIngredientRequest>({
        path: `admin/ingredients/${assertResourceId(id, "Ingredient ID")}`,
        method: "PUT",
        body: request,
        signal,
      });
      return parseIngredientResponse(payload);
    },

    async deleteIngredient(id, signal) {
      await transport.request<never>({
        path: `admin/ingredients/${assertResourceId(id, "Ingredient ID")}`,
        method: "DELETE",
        responseType: "none",
        signal,
      });
    },
  };
}
