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

interface ProductDetailsDesktopProps {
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

/**
 * Centred modal panel that sits over the dimmed product grid.
 *
 * THE SHELL IS A FIXED SIZE. Content used to size the dialog, so stepping from
 * a one-line name to a two-line name — or from two ingredients to four — resized
 * the whole panel under the reader's cursor: measured across all 54 products the
 * height moved between 379px and 477px, six distinct sizes, jumping on every
 * prev/next press.
 *
 * 30rem clears the tallest product measured (477px) with room to spare, so on a
 * normal desktop nothing scrolls and short products simply enjoy the whitespace
 * — whitespace is always preferable to a dialog that moves. The `min()` keeps
 * the shell inside the viewport on short screens (the dialog's own `lg:p-8`
 * gutter is the 4rem), and only then does the content region scroll internally.
 *
 * Only what is inside the shell changes between products. The prev/next
 * transition animates the content, never the outer box.
 */
export function ProductDetailsDesktop({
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
}: ProductDetailsDesktopProps) {
  return (
    <div
      ref={panelRef}
      className="relative flex h-[min(31rem,calc(100dvh-4rem))] w-full max-w-[60rem] flex-col rounded-[1.5rem] bg-cream/97 shadow-panel ring-1 ring-olive/12 backdrop-blur-md"
    >
      <CloseButton onClose={onClose} className="absolute -top-4 -right-4 z-10" />

      <div className="flex min-h-0 flex-1 flex-col p-9 xl:p-10">
        {/* No `overflow` anywhere on this path: the open/close FLIP flies the
            photo between the card on the page and this panel, and a clipping
            ancestor would cut that flight in half. */}
        <div className="grid min-h-0 flex-1 grid-cols-[34%_1fr] gap-9">
          <div
            ref={imageRef}
            className="relative aspect-3/2 self-start overflow-hidden rounded-[1.15rem] bg-cream-deep shadow-card"
          >
            <PublicProductImage
              src={product.image}
              name={product.name}
              alt={`${product.name} product image`}
              sizes="(min-width: 1024px) 22rem, 60vw"
            />
          </div>

          {/*
            The one region allowed to scroll — and only when the shell itself is
            shorter than the text, i.e. on a short viewport, never because one
            product says more than another. `min-h-0` is what lets a stretched
            grid item shrink to its track instead of forcing the shell open, and
            `tabIndex` keeps the region reachable for keyboard readers on the
            occasions it does scroll.
          */}
          <div
            ref={contentRef}
            tabIndex={0}
            className="flex min-h-0 flex-col gap-4 overflow-y-auto"
          >
            <div data-stagger className="flex items-baseline justify-between gap-4">
              <span className="nash-label text-ink-faint">
                Nash {category?.name ?? ""}
              </span>
              <span className="nash-label text-ink-faint">
                Product {position.index + 1} of {position.total}
              </span>
            </div>

            <div
              data-stagger
              className="flex items-start justify-between gap-8 border-b border-olive/15 pb-4"
            >
              <h3
                id={titleId}
                className="max-w-[22ch] font-serif text-[2.3rem] leading-[0.95] tracking-[0.01em] text-ink uppercase xl:text-[2.6rem]"
              >
                {product.name}
              </h3>
              <p className="shrink-0 text-right">
                <span className="nash-label block text-[0.6rem] text-ink-faint">
                  Price
                </span>
                <span className="font-serif text-[1.25rem] font-semibold whitespace-nowrap text-ink">
                  {formatPublicMenuPrice(product.price)}
                </span>
              </p>
            </div>

            {product.description !== null && (
              <p
                data-stagger
                className="max-w-[46ch] text-[0.92rem] leading-relaxed text-ink-soft"
              >
                {product.description}
              </p>
            )}

            <div data-stagger>
              <IngredientList ingredients={product.ingredients} className="mt-1" />
            </div>
          </div>
        </div>

        {/* Outside the scroll region, so prev/next sit in exactly the same
            place for every product — the control you just pressed does not move
            out from under the pointer. */}
        {prev && next && (
          <div
            data-stagger
            data-navigator
            className="mt-8 shrink-0 border-t border-olive/20 pt-5"
          >
            <ProductNavigator prev={prev} next={next} onStep={onStep} />
          </div>
        )}
      </div>
    </div>
  );
}
