import type { PublicMenuIngredient } from "../model/public-menu-ingredient";
import type { PublicMenuSnapshot } from "../model/public-menu-snapshot";

export interface PublicMenuCategoryView {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly sortAt: number;
  readonly image: string | null;
}

export interface PublicMenuProductView {
  readonly id: number;
  readonly categoryId: number;
  readonly name: string;
  readonly description: string | null;
  readonly price: string;
  readonly image: string;
  readonly ingredients: readonly PublicMenuIngredient[];
}

export interface PublicMenuPresentation {
  readonly categories: readonly PublicMenuCategoryView[];
  readonly products: readonly PublicMenuProductView[];
  readonly initialCategoryId: number | null;
}

/**
 * The single contract-to-UI seam. Numeric identity and exact decimal text are
 * preserved; only the initial interaction state is derived for the client UI.
 */
export function createPublicMenuPresentation(
  snapshot: PublicMenuSnapshot,
): PublicMenuPresentation {
  const categories = snapshot.categories.map((category) => ({ ...category }));
  const products = snapshot.products.map((product) => ({
    ...product,
    ingredients: product.ingredients.map((ingredient) => ({ ...ingredient })),
  }));

  return {
    categories,
    products,
    initialCategoryId: categories[0]?.id ?? null,
  };
}
