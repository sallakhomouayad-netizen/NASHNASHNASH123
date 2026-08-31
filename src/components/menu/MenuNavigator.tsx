"use client";

import { useRef, useState } from "react";
import { CategoryNavigator } from "@/components/menu/CategoryNavigator";
import { SearchBar } from "@/components/menu/SearchBar";
import { useMenu } from "@/components/menu/menu-context";
import { ScrollTrigger, useGSAP } from "@/lib/gsap";

/**
 * Owns the sticky behaviour of the category navigator.
 *
 * The navigator starts in the natural flow under the header and pins to the top
 * once the reader moves into the catalogue, so "which category am I in?" is
 * always answerable. Sticking is a quiet change of state, not a different
 * component: the same two-left / active / two-right composition simply scales
 * down, gains a translucent cream veil (the real ornament still reads through
 * it) and a hairline.
 *
 * Important: the pinned container keeps a *constant* flow height. The band that
 * shrinks is an absolutely-positioned veil, and the fan moves by transform, so
 * sticking never re-flows the document — otherwise every in-flight scroll tween
 * would be re-targeted (and killed) the moment the bar changed size.
 *
 * The search field deliberately sits outside the pinned area: while scrolling
 * the catalogue, priority belongs to the categories and the products, so search
 * scrolls away with the rest of the page.
 */
export function MenuNavigator() {
  const { categories, products } = useMenu();
  const [stuck, setStuck] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const trigger = ScrollTrigger.create({
      trigger: sentinel,
      start: "top top",
      onEnter: () => setStuck(true),
      onLeaveBack: () => setStuck(false),
    });

    return () => trigger.kill();
  });

  if (categories.length === 0) return null;

  return (
    <>
      <div ref={sentinelRef} aria-hidden="true" className="h-px w-full" />

      <div
        data-nash-sticky
        data-stuck={stuck}
        className="group/sticky sticky top-0 z-20 h-[8.5rem] md:h-[9.75rem] lg:h-[10.5rem]"
      >
        {/* Frosted band — absolute, so its height can change freely.
            The stuck desktop height is the compact browsing rail. Measured:
            the fan's own `--fan-*` compaction (globals.css) puts its lowest
            painted pixel — the outer slot's label — at ~119px, so 7.75rem
            gives that label a few pixels of clearance above the hairline
            instead of sitting on it. Those 4px over the previous 7.5rem are
            what let the compact fan keep a real 20px arc rather than
            flattening into a straight row; it is still 28px under the 152px
            the rail started at. Mobile and tablet keep their existing
            bands. */}
        <div
          data-nash-veil
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-full transition-all duration-[340ms] ease-nash group-data-[stuck=true]/sticky:h-[7.5rem] group-data-[stuck=true]/sticky:bg-cream/70 group-data-[stuck=true]/sticky:backdrop-blur-xl md:group-data-[stuck=true]/sticky:h-[8.25rem] lg:group-data-[stuck=true]/sticky:h-[7.75rem]"
        >
          <span className="absolute inset-x-0 bottom-0 h-px bg-olive/20 opacity-0 transition-opacity duration-[340ms] ease-nash group-data-[stuck=true]/sticky:opacity-100" />
        </div>

        <div className="absolute inset-x-0 top-0 mx-auto w-full max-w-[1240px] px-5 pt-3 transition-transform duration-[340ms] ease-nash group-data-[stuck=true]/sticky:-translate-y-2 lg:px-12 lg:pt-3">
          <CategoryNavigator compact={stuck} />
        </div>
      </div>

      {products.length > 0 && (
        <div className="mx-auto w-full max-w-[1240px] px-5 lg:px-12">
          <SearchBar />
        </div>
      )}
    </>
  );
}
