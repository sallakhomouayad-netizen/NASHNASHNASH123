import type {
  PublicMenuCategoryView,
  PublicMenuProductView,
} from "./public-menu-presentation";

export function normalizePublicMenuQuery(value: string): string {
  return value.toLowerCase().trim();
}

/** Preserves the accepted case-insensitive all-token local-search semantics. */
export function searchPublicMenuProducts(
  products: readonly PublicMenuProductView[],
  categories: readonly PublicMenuCategoryView[],
  query: string,
): readonly PublicMenuProductView[] {
  const needle = normalizePublicMenuQuery(query);
  if (needle.length === 0) {
    return products;
  }

  const categoryNames = new Map(
    categories.map((category) => [category.id, category.name] as const),
  );
  const tokens = needle.split(/\s+/u);

  return products.filter((product) => {
    const haystack = [
      product.name,
      product.description ?? "",
      categoryNames.get(product.categoryId) ?? "",
      ...product.ingredients.map((ingredient) => ingredient.name),
    ]
      .join(" ")
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });
}
