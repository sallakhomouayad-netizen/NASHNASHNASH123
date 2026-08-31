"use client";

import { useCallback, useRef } from "react";
import { useMenu } from "@/components/menu/menu-context";
import { ProductCard } from "@/components/menu/ProductCard";
import {
  PublicMenuCategoryEmptyState,
  PublicMenuGlobalEmptyState,
} from "@/components/menu/PublicMenuState";
import type { PublicMenuProductView } from "@/features/public-menu/presentation/public-menu-presentation";
import { EASE, gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";

/** Explicit 12-column responsive Product grid. */
function ProductGrid({
  products,
  eager = false,
}: {
  products: readonly PublicMenuProductView[];
  eager?: boolean;
}) {
  return (
    <div className="grid grid-cols-12 gap-x-5 gap-y-6 md:gap-x-6 lg:gap-x-7 lg:gap-y-9">
      {products.map((product, index) => (
        <div key={product.id} className="col-span-12 md:col-span-6 lg:col-span-4">
          <ProductCard product={product} eager={eager && index < 3} />
        </div>
      ))}
    </div>
  );
}

export function ProductCatalog() {
  const {
    categories,
    products,
    isSearching,
    results,
    query,
    registerSection,
    syncCategory,
  } = useMenu();

  const rootRef = useRef<HTMLDivElement>(null);
  const sectionsRef = useRef(new Map<number, HTMLElement>());

  const setSectionRef = useCallback(
    (id: number, node: HTMLElement | null) => {
      if (node) sectionsRef.current.set(id, node);
      else sectionsRef.current.delete(id);
      registerSection(id, node);
    },
    [registerSection],
  );

  /** The upper-middle section owns the fan's active Category. */
  useGSAP(
    () => {
      if (isSearching) return;

      const triggers = categories
        .map((category, index) => {
          const section = sectionsRef.current.get(category.id);
          if (!section) return null;
          return ScrollTrigger.create({
            trigger: section,
            start: "top 45%",
            end: "bottom 45%",
            refreshPriority: index,
            onToggle: (self) => {
              if (self.isActive) syncCategory(category.id);
            },
          });
        })
        .filter(Boolean) as ScrollTrigger[];

      document.fonts?.ready.then(() => ScrollTrigger.refresh());
      return () => triggers.forEach((trigger) => trigger.kill());
    },
    { dependencies: [isSearching, categories, syncCategory], revertOnUpdate: true },
  );

  /** Browsing uses batched reveals; Search re-staggers its current result set. */
  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const cards = gsap.utils.toArray<HTMLElement>("[data-reveal='card']", root);
      if (!cards.length) return;

      if (isSearching) {
        gsap.fromTo(
          cards,
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.5,
            stagger: 0.035,
            ease: EASE,
            overwrite: true,
          },
        );
        return;
      }

      gsap.set(cards, { y: 26, opacity: 0 });
      const batches = ScrollTrigger.batch(cards, {
        start: "top 90%",
        once: true,
        interval: 0.08,
        batchMax: 6,
        onEnter: (batch) =>
          gsap.to(batch, {
            y: 0,
            opacity: 1,
            duration: 0.8,
            stagger: 0.08,
            ease: EASE,
            overwrite: true,
          }),
      });

      return () => batches.forEach((batch) => batch.kill());
    },
    {
      dependencies: [isSearching, isSearching ? query : "browse"],
      revertOnUpdate: true,
      scope: rootRef,
    },
  );

  if (categories.length === 0) {
    return <PublicMenuGlobalEmptyState />;
  }

  const firstPopulatedCategoryId = categories.find((category) =>
    products.some((product) => product.categoryId === category.id),
  )?.id;

  return (
    <div ref={rootRef} id="menu" className="scroll-mt-40">
      {isSearching ? (
        <section aria-labelledby="search-results-heading" className="pt-10 lg:pt-14">
          <header className="mb-8 flex flex-col items-center gap-3 text-center">
            <span className="nash-label text-olive">Search</span>
            <h2
              id="search-results-heading"
              className="font-serif text-[1.5rem] leading-tight text-ink sm:text-[1.9rem] lg:text-[2.4rem]"
            >
              {results.length > 0
                ? `${results.length} ${results.length === 1 ? "match" : "matches"}`
                : "Nothing on the shelf"}
            </h2>
            <p className="max-w-md text-[0.85rem] text-ink-soft">
              {results.length > 0
                ? `Everything we bake that answers to “${query}”.`
                : `We could not find anything for “${query}”. Try a flavour, an ingredient or a category.`}
            </p>
            <span aria-hidden="true" className="h-px w-14 bg-olive/40" />
          </header>
          {results.length > 0 && <ProductGrid products={results} />}
        </section>
      ) : (
        categories.map((category) => {
          const items = products.filter(
            (product) => product.categoryId === category.id,
          );
          return (
            <section
              key={category.id}
              id={`category-${category.id}`}
              ref={(node) => setSectionRef(category.id, node)}
              aria-labelledby={`category-${category.id}-heading`}
              className="pt-5 pb-9 lg:pt-6 lg:pb-12"
            >
              <h2 id={`category-${category.id}-heading`} className="sr-only">
                {category.name}
              </h2>
              {items.length > 0 ? (
                <ProductGrid
                  products={items}
                  eager={category.id === firstPopulatedCategoryId}
                />
              ) : (
                <PublicMenuCategoryEmptyState categoryName={category.name} />
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
