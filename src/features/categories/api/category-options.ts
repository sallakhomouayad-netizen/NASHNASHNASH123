import type { CategoryApi } from "./category-api";

export interface CategoryOption {
  readonly id: number;
  readonly name: string;
}

/** The contract caps `pageSize` at 100, so that is the most efficient page. */
const OPTIONS_PAGE_SIZE = 100;

/**
 * A hard ceiling on how much of the Category table this helper will read.
 * Product screens need Category names, and the Product DTOs only carry
 * `categoryId`. Reading the Category table in bounded pages is the documented
 * way to resolve them — but it must never become an unbounded download, so this
 * stops at 500 Categories and reports that it truncated.
 */
const MAX_OPTION_PAGES = 5;

export interface CategoryOptionsResult {
  readonly options: readonly CategoryOption[];
  /** True when more Categories exist than this bounded lookup read. */
  readonly truncated: boolean;
}

export async function loadCategoryOptions(
  api: CategoryApi,
  signal?: AbortSignal,
): Promise<CategoryOptionsResult> {
  const options: CategoryOption[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const result = await api.listCategories({
      page,
      pageSize: OPTIONS_PAGE_SIZE,
      ...(signal === undefined ? {} : { signal }),
    });

    for (const item of result.items) {
      options.push({ id: item.id, name: item.name });
    }

    totalPages = result.meta.totalPages;
    page += 1;
  } while (page <= totalPages && page <= MAX_OPTION_PAGES);

  return { options, truncated: totalPages > MAX_OPTION_PAGES };
}

export function toCategoryNameLookup(
  options: readonly CategoryOption[],
): ReadonlyMap<number, string> {
  return new Map(options.map((option) => [option.id, option.name]));
}
