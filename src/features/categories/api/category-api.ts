import type { AuthenticatedHttpTransport } from "../../../lib/auth/session/authenticated-transport";
import type { CreateCategoryRequest, UpdateCategoryRequest } from "../model/category-requests";
import {
  parseCategoryImageUploadResponse,
  parseCategoryResponse,
  parsePaginatedCategoriesResponse,
} from "../model/category-response-adapter";
import type { CategoryImageUpload, CategoryListResult, CategoryRecord } from "../model/category";

export interface CategoryListQuery {
  readonly page: number;
  readonly pageSize: number;
  readonly search?: string;
  readonly signal?: AbortSignal;
}

export interface CategoryApi {
  listCategories(query: CategoryListQuery): Promise<CategoryListResult>;
  getCategory(id: number, signal?: AbortSignal): Promise<CategoryRecord>;
  createCategory(request: CreateCategoryRequest, signal?: AbortSignal): Promise<CategoryRecord>;
  updateCategory(id: number, request: UpdateCategoryRequest, signal?: AbortSignal): Promise<CategoryRecord>;
  deleteCategory(id: number, signal?: AbortSignal): Promise<void>;
  uploadCategoryImage(file: File, signal?: AbortSignal): Promise<CategoryImageUpload>;
}

export function createCategoryApi(transport: AuthenticatedHttpTransport): CategoryApi {
  return {
    async listCategories(query) {
      const page = assertPaginationValue(query.page, "Category page", 1, Number.MAX_SAFE_INTEGER);
      const pageSize = assertPaginationValue(query.pageSize, "Category pageSize", 1, 100);
      const search = query.search?.trim();
      if (search && search.length > 150) {
        throw new TypeError("Category search must not exceed 150 characters.");
      }
      const payload = await transport.request<unknown>({
        path: "admin/categories",
        query: {
          page,
          pageSize,
          ...(search ? { search } : {}),
        },
        headers: { "Accept-Language": "en" },
        signal: query.signal,
      });
      return parsePaginatedCategoriesResponse(payload);
    },

    async getCategory(id, signal) {
      const categoryId = assertCategoryId(id);
      const payload = await transport.request<unknown>({
        path: `admin/categories/${categoryId}`,
        signal,
      });
      return parseCategoryResponse(payload);
    },

    async createCategory(request, signal) {
      const payload = await transport.request<unknown, CreateCategoryRequest>({
        path: "admin/categories",
        method: "POST",
        body: request,
        signal,
      });
      return parseCategoryResponse(payload);
    },

    async updateCategory(id, request, signal) {
      const categoryId = assertCategoryId(id);
      const payload = await transport.request<unknown, UpdateCategoryRequest>({
        path: `admin/categories/${categoryId}`,
        method: "PUT",
        body: request,
        signal,
      });
      return parseCategoryResponse(payload);
    },

    async deleteCategory(id, signal) {
      const categoryId = assertCategoryId(id);
      await transport.request<never>({
        path: `admin/categories/${categoryId}`,
        method: "DELETE",
        signal,
        responseType: "none",
      });
    },

    async uploadCategoryImage(file, signal) {
      const body = new FormData();
      body.append("image", file);
      const payload = await transport.request<unknown, FormData>({
        path: "admin/categories/images",
        method: "POST",
        body,
        signal,
      });
      return parseCategoryImageUploadResponse(payload);
    },
  };
}

function assertCategoryId(id: number): number {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new TypeError("Category ID must be a positive safe integer.");
  }
  return id;
}

function assertPaginationValue(value: number, label: string, minimum: number, maximum: number): number {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new TypeError(`${label} must be a safe integer between ${minimum} and ${maximum}.`);
  }
  return value;
}
