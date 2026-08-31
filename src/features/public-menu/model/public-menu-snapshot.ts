import type { PublicMenuCategory } from "./public-menu-category";
import type { PublicMenuProduct } from "./public-menu-product";

export interface PublicMenuSnapshot {
  readonly categories: readonly PublicMenuCategory[];
  readonly products: readonly PublicMenuProduct[];
}
