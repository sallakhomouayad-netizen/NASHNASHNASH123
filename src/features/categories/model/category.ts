import type { CategoryBackendSnapshot } from "./category-requests";

export interface CategoryListItem {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly sortAt: number;
  readonly image: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  /**
   * Kept on list rows because `UpdateCategoryDto` requires `name` and `nameAr`
   * even when only `sortAt` changes. Reordering from the list must pass the
   * stored bilingual values straight back, or it would overwrite a real Arabic
   * name as a side effect of moving a row.
   */
  readonly backendSnapshot: CategoryBackendSnapshot;
}

export type CategoryRecord = CategoryListItem;

export interface CategoryListResult {
  readonly items: readonly CategoryListItem[];
  readonly meta: {
    readonly page: number;
    readonly pageSize: number;
    readonly totalItems: number;
    readonly totalPages: number;
  };
}

export interface CategoryImageUpload {
  readonly path: string;
  readonly url: string;
}
