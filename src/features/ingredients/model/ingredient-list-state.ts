import {
  clampPage,
  coerceAllowedPageSize,
  normalizeSearchText,
  parseAllowedPageSize,
  parsePageNumber,
  type SearchParamsReader,
} from "../../../lib/list/list-query-state";

export const INGREDIENT_PAGE_SIZES = [10, 20, 50] as const;
export const DEFAULT_INGREDIENT_PAGE_SIZE = 20;
export const INGREDIENT_SEARCH_MAX_LENGTH = 150;

export interface IngredientListState {
  readonly page: number;
  readonly pageSize: number;
  readonly search?: string;
}

export function parseIngredientListState(params: SearchParamsReader): IngredientListState {
  const search = normalizeIngredientSearch(params.get("search"));

  return {
    page: parsePageNumber(params.get("page")),
    pageSize: parseAllowedPageSize(
      params.get("pageSize"),
      INGREDIENT_PAGE_SIZES,
      DEFAULT_INGREDIENT_PAGE_SIZE,
    ),
    ...(search ? { search } : {}),
  };
}

/** Only non-default values are serialized, so shared URLs stay readable. */
export function buildIngredientListSearchParams(
  state: IngredientListState,
): URLSearchParams {
  const params = new URLSearchParams();

  if (state.page !== 1) {
    params.set("page", String(state.page));
  }
  if (state.pageSize !== DEFAULT_INGREDIENT_PAGE_SIZE) {
    params.set("pageSize", String(state.pageSize));
  }

  const search = normalizeIngredientSearch(state.search ?? null);
  if (search) {
    params.set("search", search);
  }

  return params;
}

export function withIngredientSearch(
  state: IngredientListState,
  search: string,
): IngredientListState {
  const normalized = normalizeIngredientSearch(search);
  return {
    page: 1,
    pageSize: state.pageSize,
    ...(normalized ? { search: normalized } : {}),
  };
}

export function withIngredientPageSize(
  state: IngredientListState,
  pageSize: number,
): IngredientListState {
  return {
    page: 1,
    pageSize: coerceAllowedPageSize(
      pageSize,
      INGREDIENT_PAGE_SIZES,
      DEFAULT_INGREDIENT_PAGE_SIZE,
    ),
    ...(state.search ? { search: state.search } : {}),
  };
}

export function withIngredientPage(
  state: IngredientListState,
  page: number,
): IngredientListState {
  return { ...state, page: clampPage(page) };
}

export function normalizeIngredientSearch(value: string | null): string | undefined {
  return normalizeSearchText(value, INGREDIENT_SEARCH_MAX_LENGTH);
}
