import type {
  PublicMenuCategoryDto,
  PublicMenuIngredientDto,
  PublicMenuProductDto,
} from "../api/public-menu-dto";
import type { PublicMenuCategory } from "../model/public-menu-category";
import type { PublicMenuIngredient } from "../model/public-menu-ingredient";
import type { PublicMenuProduct } from "../model/public-menu-product";
import type { PublicMenuSnapshot } from "../model/public-menu-snapshot";

export function mapPublicMenuIngredient(
  dto: PublicMenuIngredientDto,
): PublicMenuIngredient {
  return { id: dto.id, name: dto.name };
}

export function mapPublicMenuCategory(
  dto: PublicMenuCategoryDto,
): PublicMenuCategory {
  return {
    id: dto.id,
    name: dto.name,
    description: dto.description,
    sortAt: dto.sortAt,
    image: dto.image,
  };
}

export function mapPublicMenuProduct(dto: PublicMenuProductDto): PublicMenuProduct {
  return {
    id: dto.id,
    categoryId: dto.categoryId,
    name: dto.name,
    description: dto.description,
    price: dto.price,
    image: dto.image,
    ingredients: dto.ingredients.map(mapPublicMenuIngredient),
  };
}

/**
 * Sort by Admin-owned `sortAt` while preserving source order for equal values.
 * Equal values have no documented secondary business ranking.
 */
export function orderPublicMenuCategories(
  categories: readonly PublicMenuCategory[],
): readonly PublicMenuCategory[] {
  return categories
    .map((category, sourceIndex) => ({ category, sourceIndex }))
    .sort(
      (left, right) =>
        left.category.sortAt - right.category.sortAt ||
        left.sourceIndex - right.sourceIndex,
    )
    .map(({ category }) => category);
}

export function mapPublicMenuSnapshot(
  categoryDtos: readonly PublicMenuCategoryDto[],
  productDtos: readonly PublicMenuProductDto[],
): PublicMenuSnapshot {
  return createPublicMenuSnapshot(
    categoryDtos.map(mapPublicMenuCategory),
    productDtos.map(mapPublicMenuProduct),
  );
}

export function createPublicMenuSnapshot(
  categoryModels: readonly PublicMenuCategory[],
  productModels: readonly PublicMenuProduct[],
): PublicMenuSnapshot {
  const categories = orderPublicMenuCategories(categoryModels);
  assertUniqueIds(categories, "Category");
  const categoryIds = new Set(categories.map((category) => category.id));
  const products = [...productModels];
  assertUniqueIds(products, "Product");

  for (const product of products) {
    if (!categoryIds.has(product.categoryId)) {
      throw new TypeError(
        `Public Menu Product ${product.id} references an unknown Category.`,
      );
    }
  }

  return { categories, products };
}

function assertUniqueIds(
  records: readonly { readonly id: number }[],
  label: string,
): void {
  const ids = new Set<number>();
  for (const record of records) {
    if (ids.has(record.id)) {
      throw new TypeError(`Public Menu ${label} IDs must be unique.`);
    }
    ids.add(record.id);
  }
}

export function getInitialPublicMenuCategoryId(
  snapshot: PublicMenuSnapshot,
): number | undefined {
  return snapshot.categories[0]?.id;
}
