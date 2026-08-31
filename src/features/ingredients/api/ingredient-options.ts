import type { IngredientListItem } from "../model/ingredient";
import type { IngredientApi } from "./ingredient-api";

/** The contract caps `pageSize` at 100. */
const OPTIONS_PAGE_SIZE = 100;

/**
 * Bounded ceiling for the Product form's Ingredient picker. Reading the whole
 * Ingredient library in pages is the only way to offer a picker — there is no
 * "resolve these ids" endpoint — but it must never become an unbounded download.
 */
const MAX_OPTION_PAGES = 5;

export interface IngredientOptionsResult {
  readonly options: readonly IngredientListItem[];
  /** True when more Ingredients exist than this bounded lookup read. */
  readonly truncated: boolean;
}

export async function loadIngredientOptions(
  api: IngredientApi,
  signal?: AbortSignal,
): Promise<IngredientOptionsResult> {
  const options: IngredientListItem[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const result = await api.listIngredients({
      page,
      pageSize: OPTIONS_PAGE_SIZE,
      ...(signal === undefined ? {} : { signal }),
    });

    options.push(...result.items);
    totalPages = result.meta.totalPages;
    page += 1;
  } while (page <= totalPages && page <= MAX_OPTION_PAGES);

  return { options, truncated: totalPages > MAX_OPTION_PAGES };
}
