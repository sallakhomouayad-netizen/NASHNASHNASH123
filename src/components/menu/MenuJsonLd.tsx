import {
  createPublicMenuJsonLd,
  serializePublicMenuJsonLd,
} from "@/features/public-menu/presentation/menu-json-ld";
import type {
  PublicMenuCategoryView,
  PublicMenuProductView,
} from "@/features/public-menu/presentation/public-menu-presentation";

/** Dynamic schema.org Menu generated from the same validated data shown on screen. */
export function MenuJsonLd({
  categories,
  products,
}: {
  categories: readonly PublicMenuCategoryView[];
  products: readonly PublicMenuProductView[];
}) {
  const data = createPublicMenuJsonLd(categories, products);

  return (
    <script
      type="application/ld+json"
      // Validated text is serialized as JSON and `<` is escaped so content can
      // never terminate the script element.
      dangerouslySetInnerHTML={{ __html: serializePublicMenuJsonLd(data) }}
    />
  );
}
