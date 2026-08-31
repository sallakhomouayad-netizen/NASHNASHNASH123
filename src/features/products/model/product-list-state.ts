import {
  clampPage,
  coerceAllowedPageSize,
  normalizeSearchText,
  parseAllowedPageSize,
  parsePageNumber,
  type SearchParamsReader,
} from "../../../lib/list/list-query-state";

export const PRODUCT_PAGE_SIZES = [10, 20, 50] as const;
export const DEFAULT_PRODUCT_PAGE_SIZE = 20;
export const PRODUCT_SEARCH_MAX_LENGTH = 150;

/**
 * Two genuinely different backend endpoints, exposed as an explicit user choice
 * rather than hidden heuristics:
 *
 * - `products` → `GET /admin/products/details`, matching Product `name`/`nameAr`,
 *   and returning `ingredients[]` per row.
 * - `ingredients` → `GET /admin/products/search/advanced`, additionally matching
 *   Ingredient `name`/`nameAr`, but returning rows *without* `ingredients[]`.
 *
 * Neither endpoint matches Category names, so no Category search is offered.
 */
export type ProductSearchMode = "products" | "ingredients";

export const PRODUCT_SEARCH_MODES: readonly ProductSearchMode[] = [
  "products",
  "ingredients",
] as const;

export const DEFAULT_PRODUCT_SEARCH_MODE: ProductSearchMode = "products";

export interface ProductListState {
  readonly page: number;
  readonly pageSize: number;
  readonly search?: string;
  readonly mode: ProductSearchMode;
}

export function parseProductListState(params: SearchParamsReader): ProductListState {
  const search = normalizeProductSearch(params.get("search"));
  const rawMode = params.get("mode");

  return {
    page: parsePageNumber(params.get("page")),
    pageSize: parseAllowedPageSize(
      params.get("pageSize"),
      PRODUCT_PAGE_SIZES,
      DEFAULT_PRODUCT_PAGE_SIZE,
    ),
    ...(search ? { search } : {}),
    mode: isProductSearchMode(rawMode) ? rawMode : DEFAULT_PRODUCT_SEARCH_MODE,
  };
}

export function buildProductListSearchParams(state: ProductListState): URLSearchParams {
  const params = new URLSearchParams();

  if (state.page !== 1) {
    params.set("page", String(state.page));
  }
  if (state.pageSize !== DEFAULT_PRODUCT_PAGE_SIZE) {
    params.set("pageSize", String(state.pageSize));
  }

  const search = normalizeProductSearch(state.search ?? null);
  if (search) {
    params.set("search", search);
  }

  // Advanced search requires a term, so the mode is only meaningful with one.
  if (state.mode !== DEFAULT_PRODUCT_SEARCH_MODE && search) {
    params.set("mode", state.mode);
  }

  return params;
}

export function withProductSearch(
  state: ProductListState,
  search: string,
): ProductListState {
  const normalized = normalizeProductSearch(search);
  return {
    page: 1,
    pageSize: state.pageSize,
    ...(normalized ? { search: normalized } : {}),
    mode: state.mode,
  };
}

export function withProductSearchMode(
  state: ProductListState,
  mode: ProductSearchMode,
): ProductListState {
  return {
    page: 1,
    pageSize: state.pageSize,
    ...(state.search ? { search: state.search } : {}),
    mode: isProductSearchMode(mode) ? mode : DEFAULT_PRODUCT_SEARCH_MODE,
  };
}

export function withProductPageSize(
  state: ProductListState,
  pageSize: number,
): ProductListState {
  return {
    page: 1,
    pageSize: coerceAllowedPageSize(
      pageSize,
      PRODUCT_PAGE_SIZES,
      DEFAULT_PRODUCT_PAGE_SIZE,
    ),
    ...(state.search ? { search: state.search } : {}),
    mode: state.mode,
  };
}

export function withProductPage(state: ProductListState, page: number): ProductListState {
  return { ...state, page: clampPage(page) };
}

export function normalizeProductSearch(value: string | null): string | undefined {
  return normalizeSearchText(value, PRODUCT_SEARCH_MAX_LENGTH);
}

/**
 * Advanced search has a **required** `q` parameter, so the advanced endpoint is
 * only used when there is actually a term to send.
 */
export function usesAdvancedSearch(state: ProductListState): boolean {
  return state.mode === "ingredients" && Boolean(state.search);
}

function isProductSearchMode(value: string | null): value is ProductSearchMode {
  return value !== null && (PRODUCT_SEARCH_MODES as readonly string[]).includes(value);
}
