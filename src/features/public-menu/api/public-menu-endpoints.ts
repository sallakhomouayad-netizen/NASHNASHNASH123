import { readPositiveSafeInteger } from "../../../lib/api/adapters/parse";
import type { PublicMenuLanguage } from "./public-menu-dto";

export const PUBLIC_MENU_SEARCH_MAX_LENGTH = 150;

export const PUBLIC_MENU_ENDPOINTS = {
  categories: "menu/categories",
  products: "menu/products",
} as const;

export function assertPublicMenuLanguage(value: PublicMenuLanguage): PublicMenuLanguage {
  if (value !== "en" && value !== "ar") {
    throw new TypeError('Public Menu language must be exactly "en" or "ar".');
  }
  return value;
}

export function publicMenuProductsByCategoryPath(categoryId: number): string {
  return `${PUBLIC_MENU_ENDPOINTS.categories}/${readPositiveSafeInteger(
    categoryId,
    "Public Menu Category ID",
  )}/products`;
}

export function publicMenuProductPath(productId: number): string {
  return `${PUBLIC_MENU_ENDPOINTS.products}/${readPositiveSafeInteger(
    productId,
    "Public Menu Product ID",
  )}`;
}

export function normalizePublicMenuSearch(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new TypeError("Public Menu Product search must be a string.");
  }

  const search = value.trim();
  if (search.length === 0) {
    return undefined;
  }
  if (search.length > PUBLIC_MENU_SEARCH_MAX_LENGTH) {
    throw new TypeError(
      `Public Menu Product search must not exceed ${PUBLIC_MENU_SEARCH_MAX_LENGTH} characters.`,
    );
  }

  return search;
}
