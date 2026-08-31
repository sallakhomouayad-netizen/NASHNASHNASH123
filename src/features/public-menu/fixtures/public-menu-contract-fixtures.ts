import type {
  PublicMenuCategoryDto,
  PublicMenuIngredientDto,
  PublicMenuProductDto,
} from "../api/public-menu-dto";

export function publicMenuIngredientFixture(
  overrides: Partial<PublicMenuIngredientDto> = {},
): PublicMenuIngredientDto {
  return {
    id: 1,
    name: "Chocolate",
    ...overrides,
  };
}

export function publicMenuCategoryFixture(
  overrides: Partial<PublicMenuCategoryDto> = {},
): PublicMenuCategoryDto {
  return {
    id: 1,
    name: "Cakes",
    description: "Fresh cakes",
    sortAt: 1,
    image: "https://media.example.test/categories/cakes.webp",
    ...overrides,
  };
}

export function publicMenuProductFixture(
  overrides: Partial<PublicMenuProductDto> = {},
): PublicMenuProductDto {
  return {
    id: 1,
    categoryId: 1,
    name: "Chocolate Cake",
    description: "Rich chocolate cake",
    price: "12.50",
    image: "https://media.example.test/products/chocolate-cake.webp",
    ingredients: [publicMenuIngredientFixture()],
    ...overrides,
  };
}

/** Fixtures prove the contract layer accepts arbitrary 0..N Category counts. */
export function publicMenuCategoryCountFixture(
  count: number,
): readonly PublicMenuCategoryDto[] {
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new TypeError("Fixture Category count must be a non-negative safe integer.");
  }

  return Array.from({ length: count }, (_, index) =>
    publicMenuCategoryFixture({
      id: index + 1,
      name: `Category ${index + 1}`,
      sortAt: index + 1,
    }),
  );
}

export const PUBLIC_MENU_LONG_CONTENT_FIXTURE = {
  category: publicMenuCategoryFixture({
    name: "A very long Category name intended to exercise future fan resilience without parser truncation",
    description:
      "A long localized Category description that remains intact at the contract boundary and is not shortened by parsing.",
  }),
  product: publicMenuProductFixture({
    name: "A deliberately long Product name that presentation code may later clamp without changing contract data",
    description:
      "A long Product description with enough content to prove that Phase 3 preserves backend text exactly for the future UI layer.",
    ingredients: Array.from({ length: 8 }, (_, index) =>
      publicMenuIngredientFixture({
        id: index + 1,
        name: `Ingredient ${index + 1}`,
      }),
    ),
  }),
} as const;
