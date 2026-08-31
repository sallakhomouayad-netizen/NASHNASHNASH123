import type { PublicMenuIngredient } from "./public-menu-ingredient";

/** Phase-4-ready Product model. Price remains exact backend decimal text. */
export interface PublicMenuProduct {
  readonly id: number;
  readonly categoryId: number;
  readonly name: string;
  readonly description: string | null;
  readonly price: string;
  readonly image: string;
  readonly ingredients: readonly PublicMenuIngredient[];
}
