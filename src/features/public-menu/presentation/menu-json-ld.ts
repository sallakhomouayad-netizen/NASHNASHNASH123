import type {
  PublicMenuCategoryView,
  PublicMenuProductView,
} from "./public-menu-presentation";

export interface PublicMenuJsonLd {
  readonly "@context": "https://schema.org";
  readonly "@type": "Menu";
  readonly name: string;
  readonly hasMenuSection: readonly Record<string, unknown>[];
}

export function createPublicMenuJsonLd(
  categories: readonly PublicMenuCategoryView[],
  products: readonly PublicMenuProductView[],
): PublicMenuJsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Menu",
    name: "Nash Artisanal Bakery Menu",
    hasMenuSection: categories.map((category) => {
      const section: Record<string, unknown> = {
        "@type": "MenuSection",
        name: category.name,
        hasMenuItem: products
          .filter((product) => product.categoryId === category.id)
          .map((product) => {
            const menuItem: Record<string, unknown> = {
              "@type": "MenuItem",
              name: product.name,
              offers: {
                "@type": "Offer",
                price: product.price,
                priceCurrency: "SYP",
              },
            };
            if (product.description !== null) {
              menuItem.description = product.description;
            }
            return menuItem;
          }),
      };
      if (category.description !== null) {
        section.description = category.description;
      }
      return section;
    }),
  };
}

export function serializePublicMenuJsonLd(data: PublicMenuJsonLd): string {
  return JSON.stringify(data).replace(/</gu, "\\u003c");
}
