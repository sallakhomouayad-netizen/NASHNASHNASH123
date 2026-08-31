"use client";

import { useEffect, useRef } from "react";
import { ClearIcon, SearchIcon } from "@/components/icons/ui";
import { useMenu } from "@/components/menu/menu-context";
import { useIsSearchInline } from "@/hooks/useMediaQuery";
import { EASE, gsap, useGSAP } from "@/lib/gsap";

/**
 * How far the reader has to travel from where the field opened before an empty
 * search is taken as "I came here to browse, not to type". Comfortably past
 * momentum wobble and address-bar collapse, comfortably short of a deliberate
 * scroll into the products.
 */
const BROWSE_INTENT_PX = 48;

/**
 * The search field is always present from `md` up; below that it is revealed by
 * the header icon. The collapsed state is pure CSS so the wider layout never
 * flashes, and GSAP only takes over once the user actually toggles it.
 */
export function SearchBar() {
  const {
    query,
    setQuery,
    searchExpanded,
    dismissSearch,
    results,
    isSearching,
  } = useMenu();
  const isInline = useIsSearchInline();
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /** Tracks the previous state so the first render leaves the CSS in charge. */
  const wasExpanded = useRef(searchExpanded);

  useEffect(() => {
    if (searchExpanded) inputRef.current?.focus();
  }, [searchExpanded]);

  /**
   * Auto-collapse: an empty field that the reader has scrolled away from is
   * just furniture, and on a phone it is expensive furniture. Once they travel
   * `BROWSE_INTENT_PX` past the lowest point they have reached since opening it,
   * the field stands down.
   *
   * The baseline tracks the *lowest* scroll position seen rather than the
   * position at mount, because opening the field tweens the page back to the
   * top: measuring once would leave a stale baseline hundreds of pixels below
   * where the reader actually ends up.
   *
   * A live query is never collapsed out from under someone — that would throw
   * away work they can see the results of. Only `query === ""` arms this, so
   * typing disarms it and the effect tears down.
   */
  useEffect(() => {
    if (isInline || !searchExpanded || query) return;

    let baseline = window.scrollY;
    let done = false;

    const onScroll = () => {
      if (done) return;
      const y = window.scrollY;
      if (y < baseline) {
        baseline = y;
        return;
      }
      if (y - baseline > BROWSE_INTENT_PX) {
        done = true;
        dismissSearch({ restoreFocus: false });
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isInline, searchExpanded, query, dismissSearch]);

  useGSAP(
    () => {
      const el = wrapRef.current;
      if (!el) return;

      const changed = wasExpanded.current !== searchExpanded;
      wasExpanded.current = searchExpanded;

      if (isInline) {
        // Hand control back to the `md:` classes.
        gsap.set(el, { clearProps: "height,opacity" });
        return;
      }
      // Nothing to animate until the reader actually toggles the field.
      if (!changed) return;

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      gsap.to(el, {
        height: searchExpanded ? "auto" : 0,
        opacity: searchExpanded ? 1 : 0,
        // Short enough to feel like the field simply arrived. The old 0.5s read
        // as the layout rearranging itself around the reader.
        duration: reduced ? 0 : 0.22,
        ease: EASE,
        overwrite: "auto",
      });
    },
    { dependencies: [isInline, searchExpanded] },
  );

  return (
    <div
      ref={wrapRef}
      id="nash-search"
      className="h-0 overflow-hidden opacity-0 md:h-auto md:overflow-visible md:opacity-100"
    >
      <form
        role="search"
        onSubmit={(event) => event.preventDefault()}
        className="mx-auto w-full max-w-[30rem] pt-4 md:pt-0"
      >
        <label className="group flex items-center gap-3 rounded-full border border-olive/20 bg-cream-soft/90 px-5 py-3 shadow-card backdrop-blur-sm transition-all duration-400 ease-nash focus-within:border-olive/60 focus-within:shadow-lift">
          <SearchIcon className="size-[1.15rem] shrink-0 text-olive transition-transform duration-400 ease-nash group-focus-within:scale-110" />
          <span className="sr-only">Search the Nash menu</span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.preventDefault();
              if (isInline) {
                // The field is permanent here, so Escape empties it rather than
                // dismissing something that cannot be dismissed.
                setQuery("");
                return;
              }
              dismissSearch({ restoreFocus: true });
            }}
            placeholder="Search ...."
            autoComplete="off"
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-[0.95rem] text-ink outline-none placeholder:text-ink-faint [&::-webkit-search-cancel-button]:hidden"
          />
          {/*
            Two different controls wearing one glyph, and conflating them is
            what broke it. Inline (md+) the field is permanent, so this clears
            the query and is meaningless when the query is already empty.
            On mobile the field is an overlay the reader needs a way out of, so
            it is a real dismiss control: never disabled — an empty field is
            exactly when someone wants it gone — it drops any query, closes the
            field and hands focus back to the header trigger.

            `preventDefault` matters: this button sits inside the <label>, and
            without it the label's activation behaviour re-focuses the input on
            the way out, which looked like the field refusing to close.
          */}
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              if (isInline) {
                setQuery("");
                inputRef.current?.focus();
                return;
              }
              dismissSearch({ restoreFocus: true });
            }}
            disabled={isInline && !query}
            className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-ink-faint transition-all duration-300 ease-nash hover:text-olive-dark disabled:cursor-default disabled:opacity-35"
          >
            <ClearIcon className="size-[1.35rem]" />
            <span className="sr-only">
              {isInline ? "Clear search" : "Close search"}
            </span>
          </button>
        </label>

        {/* Screen-reader feedback for the live filtered count. */}
        <p aria-live="polite" className="sr-only">
          {isSearching ? `${results.length} products match your search.` : ""}
        </p>
      </form>
    </div>
  );
}
