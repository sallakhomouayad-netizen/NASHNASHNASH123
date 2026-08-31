import { NashIntroProvider } from "@/components/intro/intro-context";
import { MenuFooter } from "@/components/menu/MenuFooter";
import { MenuHeader } from "@/components/menu/MenuHeader";
import { MenuJsonLd } from "@/components/menu/MenuJsonLd";
import { MenuNavigator } from "@/components/menu/MenuNavigator";
import { MenuProvider } from "@/components/menu/menu-context";
import { ProductCatalog } from "@/components/menu/ProductCatalog";
import { ProductDetails } from "@/components/menu/ProductDetails";
import { PublicMenuErrorState } from "@/components/menu/PublicMenuState";
import type { PublicMenuPresentation } from "@/features/public-menu/presentation/public-menu-presentation";

interface PublicMenuExperienceProps {
  readonly presentation: PublicMenuPresentation | null;
}

/** The accepted NASH shell, fed by one validated server snapshot or a safe error. */
export function PublicMenuExperience({
  presentation,
}: PublicMenuExperienceProps) {
  const categories = presentation?.categories ?? [];
  const products = presentation?.products ?? [];
  const initialCategoryId = presentation?.initialCategoryId ?? null;

  return (
    <MenuProvider
      categories={categories}
      products={products}
      initialCategoryId={initialCategoryId}
    >
      <NashIntroProvider>
        <div
          id="nash-page"
          data-nash-surface
          className="relative flex min-h-svh flex-col"
        >
          <a
            href="#menu"
            className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-olive focus:px-4 focus:py-2 focus:text-sm focus:text-cream"
          >
            Skip to the menu
          </a>

          <MenuHeader />

          <main className="relative flex-1">
            <h1 className="sr-only">Nash Artisanal Bakery — full menu</h1>

            {presentation === null ? (
              <PublicMenuErrorState />
            ) : (
              <>
                <MenuNavigator />
                <div className="mx-auto w-full max-w-[1240px] px-5 pb-16 lg:px-12 lg:pb-20">
                  <ProductCatalog />
                </div>
              </>
            )}
          </main>

          <MenuFooter />
        </div>

        {presentation !== null && <ProductDetails />}

        {presentation !== null && (
          <MenuJsonLd categories={categories} products={products} />
        )}
      </NashIntroProvider>
    </MenuProvider>
  );
}
