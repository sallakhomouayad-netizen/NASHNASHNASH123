"use client";

import { ArrowRightIcon } from "@/components/icons/ui";
import { useMenu } from "@/components/menu/menu-context";
import { PublicProductImage } from "@/components/menu/PublicProductImage";
import { formatPublicMenuPrice } from "@/features/public-menu/presentation/format-public-menu-price";
import type { PublicMenuProductView } from "@/features/public-menu/presentation/public-menu-presentation";

interface ProductCardProps {
  product: PublicMenuProductView;
  /**
   * First row of the first section. Which card is the LCP element depends on
   * the viewport (one column on mobile, three on desktop), so these load
   * eagerly with a high fetch priority rather than using `preload`.
   */
  eager?: boolean;
}

/**
 * One card, two layouts:
 * - mobile: horizontal list card on cream, olive accent stacked underneath;
 * - desktop (lg+): photo card with the olive information panel laid over the
 *   bottom of the image.
 *
 * Hover/press motion is CSS-driven on purpose — 48 cards each holding a GSAP
 * instance would cost far more than transform transitions do.
 */
export function ProductCard({ product, eager = false }: ProductCardProps) {
  const { open } = useMenu();

  return (
    <article
      data-product-id={product.id}
      data-reveal="card"
      className="group relative isolate"
    >
      {/*
        Mobile-only olive under-stroke — the Figma card's defining detail.

        It is the SAME rectangle as the white card: identical width, identical
        radius, pushed down 3px. The card then covers all of it except a 3px
        crescent along the bottom, and because both shapes share one radius that
        crescent tapers to nothing exactly where each bottom corner's arc meets
        the side. That is what makes the olive line wrap the lower corners
        instead of stopping short of them.

        It previously ran `inset-x-2`, i.e. 8px narrower per side than the card,
        which is precisely why no olive could ever reach the corners — the plate
        ended before the curve began. No horizontal inset now, so nothing is
        clipped and no olive appears up the sides.

        Absolutely positioned, so it adds no layout height; a transform (not
        `bottom`) carries the press state, so it stays one composited layer.
        Not rendered from `lg` up: the desktop Figma card has a clean silhouette
        with no second plate beneath.
      */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 translate-y-[3px] rounded-[1.4rem] bg-olive/70 transition-transform duration-500 ease-nash group-active:translate-y-[1px] lg:hidden"
      />

      <button
        type="button"
        onClick={() => open(product)}
        aria-haspopup="dialog"
        className="relative flex w-full cursor-pointer items-stretch gap-3.5 overflow-hidden rounded-[1.4rem] bg-cream-soft p-2.5 text-left shadow-crisp transition-all duration-500 ease-nash active:scale-[0.99] lg:block lg:gap-0 lg:rounded-[1.1rem] lg:bg-transparent lg:p-0 lg:shadow-card lg:hover:-translate-y-1 lg:hover:shadow-lift"
      >
        <span
          data-product-image
          /* Desktop cards were 4/3 — handsome, but vertically expensive enough
             that a 1440×900 viewport showed barely one row. 3/2 keeps the photo
             the dominant element and the olive panel's proportion intact while
             returning ~30px per row to product discovery. Mobile keeps its
             square thumbnail. */
          className="relative block aspect-square w-24 shrink-0 overflow-hidden rounded-[1rem] bg-cream-deep lg:aspect-3/2 lg:w-full lg:rounded-[1.1rem]"
        >
          <PublicProductImage
            src={product.image}
            name={product.name}
            /* Decorative: the Product name sits right next to it. */
            alt=""
            eager={eager}
            sizes="(min-width: 1024px) 33vw, 120px"
            className="object-cover transition-transform duration-700 ease-nash lg:group-hover:scale-[1.06]"
          />
          {/* Desktop: soft scrim so the olive panel sits on the photo cleanly. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden bg-linear-to-t from-ink/35 to-transparent to-45% lg:block"
          />
        </span>

        {/* Mobile: text column · Desktop: olive panel over the photo */}
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 pr-9 lg:absolute lg:inset-x-0 lg:bottom-0 lg:gap-0.5 lg:pr-5 lg:rounded-b-[1.1rem] lg:bg-olive/95 lg:px-5 lg:pt-4 lg:pb-4 lg:backdrop-blur-[2px] lg:transition-colors lg:duration-500 lg:group-hover:bg-olive">
          <span className="font-serif text-[1.15rem] leading-[1.2] text-ink lg:text-[0.95rem] lg:font-sans lg:font-medium lg:tracking-[0.06em] lg:text-cream lg:uppercase">
            {product.name}
          </span>
          <span className="font-serif text-[0.95rem] font-semibold text-olive lg:font-sans lg:text-[0.85rem] lg:font-normal lg:tracking-[0.04em] lg:text-cream/90">
            {formatPublicMenuPrice(product.price)}
          </span>
          <span
            aria-hidden={product.description === null ? true : undefined}
            className="line-clamp-2 min-h-[2em] text-[0.78rem] leading-snug text-ink-soft lg:line-clamp-1 lg:min-h-[1.2em] lg:text-[0.72rem] lg:leading-relaxed lg:text-cream/70"
          >
            {product.description ?? "\u00a0"}
          </span>
        </span>

        {/* Mobile affordance only; the whole card is the hit area. */}
        <span
          aria-hidden="true"
          className="absolute right-3 bottom-3 grid size-8 place-items-center rounded-full bg-olive text-cream transition-all duration-500 ease-nash group-hover:bg-olive-dark lg:hidden"
        >
          <ArrowRightIcon className="size-3.5" />
        </span>

        <span className="sr-only">View details</span>
      </button>
    </article>
  );
}
