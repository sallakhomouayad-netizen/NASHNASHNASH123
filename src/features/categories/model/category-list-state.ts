export const CATEGORY_PAGE_SIZES = [10, 20, 50] as const;
export const DEFAULT_CATEGORY_PAGE_SIZE = 20;
export const CATEGORY_SEARCH_MAX_LENGTH = 150;

export interface CategoryListState {
  readonly page: number;
  readonly pageSize: number;
  readonly search?: string;
}

interface SearchParamsReader {
  get(name: string): string | null;
}

export function parseCategoryListState(params: SearchParamsReader): CategoryListState {
  const page = parsePositiveInteger(params.get("page"), 1);
  const pageSize = parsePageSize(params.get("pageSize"));
  const search = normalizeCategorySearch(params.get("search"));

  return {
    page,
    pageSize,
    ...(search ? { search } : {}),
  };
}

export function buildCategoryListSearchParams(state: CategoryListState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.page !== 1) {
    params.set("page", String(state.page));
  }
  if (state.pageSize !== DEFAULT_CATEGORY_PAGE_SIZE) {
    params.set("pageSize", String(state.pageSize));
  }
  const search = normalizeCategorySearch(state.search ?? null);
  if (search) {
    params.set("search", search);
  }
  return params;
}

export function withCategorySearch(state: CategoryListState, search: string): CategoryListState {
  const normalized = normalizeCategorySearch(search);
  return {
    page: 1,
    pageSize: state.pageSize,
    ...(normalized ? { search: normalized } : {}),
  };
}

export function withCategoryPageSize(state: CategoryListState, pageSize: number): CategoryListState {
  return {
    page: 1,
    pageSize: CATEGORY_PAGE_SIZES.includes(pageSize as (typeof CATEGORY_PAGE_SIZES)[number])
      ? pageSize
      : DEFAULT_CATEGORY_PAGE_SIZE,
    ...(state.search ? { search: state.search } : {}),
  };
}

export function withCategoryPage(state: CategoryListState, page: number): CategoryListState {
  return {
    ...state,
    page: Number.isSafeInteger(page) && page >= 1 ? page : 1,
  };
}

export function normalizeCategorySearch(value: string | null): string | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed.slice(0, CATEGORY_SEARCH_MAX_LENGTH);
}

function parsePositiveInteger(value: string | null, fallback: number): number {
  if (value === null || !/^\d+$/u.test(value)) {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : fallback;
}

function parsePageSize(value: string | null): number {
  const parsed = parsePositiveInteger(value, DEFAULT_CATEGORY_PAGE_SIZE);
  return CATEGORY_PAGE_SIZES.includes(parsed as (typeof CATEGORY_PAGE_SIZES)[number])
    ? parsed
    : DEFAULT_CATEGORY_PAGE_SIZE;
}
