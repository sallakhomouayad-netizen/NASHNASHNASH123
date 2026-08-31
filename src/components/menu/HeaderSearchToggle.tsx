"use client";

import { SearchIcon } from "@/components/icons/ui";
import { SEARCH_TRIGGER_ID, useMenu } from "@/components/menu/menu-context";
import { gsap } from "@/lib/gsap";

/**
 * Mobile-only search affordance in the header. The search field lives below the
 * sticky navigator and scrolls away with the page, so revealing it also brings
 * the reader back to the top where it sits.
 */
export function HeaderSearchToggle({ className = "" }: { className?: string }) {
  const { products, searchExpanded, setSearchExpanded, dismissSearch } = useMenu();

  const toggle = () => {
    // Closing from the trigger is the same dismissal as the field's own X: the
    // query goes with it, so the reader is never left in filtered results with
    // the field that filtered them hidden. Focus is already here, so it stays.
    if (searchExpanded) {
      dismissSearch();
      return;
    }
    if (window.scrollY > 0) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      gsap.to(window, {
        duration: reduced ? 0 : 0.6,
        ease: "power2.inOut",
        scrollTo: { y: 0, autoKill: true },
      });
    }
    setSearchExpanded(true);
  };

  if (products.length === 0) return null;

  return (
    <button
      id={SEARCH_TRIGGER_ID}
      type="button"
      onClick={toggle}
      aria-expanded={searchExpanded}
      aria-controls="nash-search"
      className={`grid size-11 place-items-center rounded-full border border-olive/25 bg-cream-soft/60 text-ink transition duration-300 ease-nash hover:border-olive/60 hover:bg-cream-soft active:scale-95 ${className}`}
    >
      <SearchIcon className="size-5" />
      <span className="sr-only">
        {searchExpanded ? "Hide the menu search" : "Search the menu"}
      </span>
    </button>
  );
}
