import { CloseButton } from "@/components/menu/CloseButton";
import { IngredientList } from "@/components/menu/IngredientList";
import { ProductNavigator } from "@/components/menu/ProductNavigator";
import { PublicProductImage } from "@/components/menu/PublicProductImage";
import { formatPublicMenuPrice } from "@/features/public-menu/presentation/format-public-menu-price";
import type {
  PublicMenuCategoryView,
  PublicMenuProductView,
} from "@/features/public-menu/presentation/public-menu-presentation";
import type { RefObject } from "react";

interface ProductDetailsMobileProps {
  product: PublicMenuProductView;
  category: PublicMenuCategoryView | undefined;
  position: { index: number; total: number };
  prev?: PublicMenuProductView;
  next?: PublicMenuProductView;
  titleId: string;
  onStep: (delta: 1 | -1) => void;
  onClose: () => void;
  panelRef: RefObject<HTMLDivElement | null>;
  imageRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
}

/** Bottom sheet that expands out of the tapped list card. */
export function ProductDetailsMobile({
  product,
  category,
  position,
  prev,
  next,
  titleId,
  onStep,
  onClose,
  panelRef,
  imageRef,
  contentRef,
}: ProductDetailsMobileProps) {
  return (
    <div
      ref={panelRef}
      className="relative flex max-h-[94svh] w-full flex-col overflow-y-auto overscroll-contain rounded-t-[2rem] bg-detail-surface pb-6 shadow-panel"
    >
      <div className="flex shrink-0 justify-center pt-3 pb-1">
        <span aria-hidden="true" className="h-1 w-14 rounded-full bg-olive/35" />
      </div>

      <div
        ref={imageRef}
        className="relative mx-3 aspect-4/3 shrink-0 overflow-hidden rounded-[1.5rem] bg-cream-deep"
      >
        <PublicProductImage
          src={product.image}
          name={product.name}
          alt={`${product.name} product image`}
          sizes="100vw"
        />
        <CloseButton onClose={onClose} className="absolute top-3 right-3" />
      </div>

      <div ref={contentRef} className="flex flex-col gap-3 px-6 pt-5">
        <div data-stagger className="flex items-baseline justify-between gap-3">
          <span className="nash-label text-[0.6rem] text-ink-faint">
            Nash {category?.name ?? ""}
          </span>
          <span className="nash-label text-[0.6rem] text-ink-faint">
            {position.index + 1} / {position.total}
          </span>
        </div>

        <h3
          id={titleId}
          data-stagger
          className="font-serif text-[2.1rem] leading-[1.05] text-ink"
        >
          {product.name}
        </h3>

        <p
          data-stagger
          className="font-serif text-[1.15rem] font-semibold text-ink"
        >
          {formatPublicMenuPrice(product.price)}
        </p>

        {product.description !== null && (
          <p data-stagger className="text-[0.92rem] leading-relaxed text-ink-soft">
            {product.description}
          </p>
        )}

        <div data-stagger>
          <IngredientList ingredients={product.ingredients} className="mt-3" />
        </div>
      </div>

      {prev && next && (
        <div
          data-stagger
          data-navigator
          className="mx-4 mt-6 shrink-0 rounded-full border border-olive/20 bg-cream-soft/70 px-2 py-2"
        >
          <ProductNavigator prev={prev} next={next} onStep={onStep} compact />
        </div>
      )}
    </div>
  );
}
