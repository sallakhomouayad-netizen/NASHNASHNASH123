"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  PublicMenuCategoryView,
  PublicMenuProductView,
} from "@/features/public-menu/presentation/public-menu-presentation";
import {
  normalizePublicMenuQuery,
  searchPublicMenuProducts,
} from "@/features/public-menu/presentation/search-public-menu";
import { gsap } from "@/lib/gsap";

interface MenuContextValue {
  categories: readonly PublicMenuCategoryView[];
  products: readonly PublicMenuProductView[];

  /** Search */
  query: string;
  /** Updates the query and lifts the reader to the top of the results. */
  setQuery: (value: string) => void;
  isSearching: boolean;
  results: readonly PublicMenuProductView[];
  searchExpanded: boolean;
  setSearchExpanded: (value: boolean) => void;
  dismissSearch: (options?: { restoreFocus?: boolean }) => void;

  /** Category rail */
  activeCategory: number | null;
  /** Called by the scroll spy — updates the rail without moving the page. */
  syncCategory: (id: number) => void;
  /** Called by the rail — scrolls the page to that section. */
  goToCategory: (id: number) => void;
  registerSection: (id: number, element: HTMLElement | null) => void;

  /** Product details */
  selected: PublicMenuProductView | null;
  siblings: {
    index: number;
    total: number;
    prev: PublicMenuProductView;
    next: PublicMenuProductView;
  } | null;
  open: (product: PublicMenuProductView) => void;
  close: () => void;
  step: (delta: 1 | -1) => void;
}

const MenuContext = createContext<MenuContextValue | null>(null);

/** Header search trigger used when mobile dismissals restore focus. */
export const SEARCH_TRIGGER_ID = "nash-search-trigger";

/** How much of the viewport the pinned navigator actually covers. */
function stickyOffset() {
  const veil = document.querySelector<HTMLElement>("[data-nash-veil]");
  const container = document.querySelector<HTMLElement>("[data-nash-sticky]");
  return (veil?.offsetHeight ?? container?.offsetHeight ?? 0) + 14;
}

function scrollToElement(target: HTMLElement) {
  gsap.to(window, {
    duration: 0.9,
    ease: "power2.inOut",
    scrollTo: { y: target, offsetY: stickyOffset(), autoKill: false },
  });
}

interface MenuProviderProps {
  categories: readonly PublicMenuCategoryView[];
  products: readonly PublicMenuProductView[];
  /** Backend-ordered Category holding the centre slot on first load. */
  initialCategoryId?: number | null;
  children: ReactNode;
}

export function MenuProvider({
  categories,
  products,
  initialCategoryId,
  children,
}: MenuProviderProps) {
  const [query, setQueryState] = useState("");
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [activeCategoryState, setActiveCategory] = useState<number | null>(
    initialCategoryId ?? categories[0]?.id ?? null,
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const initialCategoryStillExists =
    initialCategoryId !== null &&
    initialCategoryId !== undefined &&
    categories.some((category) => category.id === initialCategoryId);
  const fallbackActiveCategory = initialCategoryStillExists
    ? initialCategoryId
    : (categories[0]?.id ?? null);
  const activeCategory =
    activeCategoryState !== null &&
    categories.some((category) => category.id === activeCategoryState)
      ? activeCategoryState
      : fallbackActiveCategory;

  const sections = useRef(new Map<number, HTMLElement>());
  /** Suppresses the scroll spy while a programmatic scroll is in flight. */
  const spyLocked = useRef(false);
  /** Category to scroll to once a search has been cleared. */
  const pendingScroll = useRef<number | null>(null);
  /** The spy stays quiet until the reader actually moves. */
  const spyArmed = useRef(false);

  const needle = normalizePublicMenuQuery(query);
  const isSearching = needle.length > 0;
  const results = useMemo(
    () => searchPublicMenuProducts(products, categories, query),
    [categories, products, query],
  );

  /** Starting a search swaps the sections for a single result list. */
  const setQuery = useCallback(
    (value: string) => {
      if (!isSearching && value.trim()) {
        const catalogue = document.getElementById("menu");
        if (catalogue) scrollToElement(catalogue);
      }
      setQueryState(value);
    },
    [isSearching],
  );

  const dismissSearch = useCallback(
    ({ restoreFocus = false }: { restoreFocus?: boolean } = {}) => {
      setQueryState("");
      setSearchExpanded(false);
      if (restoreFocus) {
        document.getElementById(SEARCH_TRIGGER_ID)?.focus();
      } else {
        const active = document.activeElement;
        if (active instanceof HTMLElement && active.closest("#nash-search")) {
          active.blur();
        }
      }
    },
    [],
  );

  const registerSection = useCallback(
    (id: number, element: HTMLElement | null) => {
      if (element) sections.current.set(id, element);
      else sections.current.delete(id);
    },
    [],
  );

  useEffect(() => {
    const arm = () => {
      spyArmed.current = true;
    };
    window.addEventListener("scroll", arm, { passive: true, once: true });
    return () => window.removeEventListener("scroll", arm);
  }, []);

  const syncCategory = useCallback((id: number) => {
    if (spyLocked.current || !spyArmed.current) return;
    setActiveCategory(id);
  }, []);

  const scrollToSection = useCallback((id: number) => {
    const target = sections.current.get(id);
    if (!target) return;

    spyArmed.current = true;
    spyLocked.current = true;
    gsap.to(window, {
      duration: 0.9,
      ease: "power2.inOut",
      scrollTo: { y: target, offsetY: stickyOffset(), autoKill: false },
      onComplete: () => {
        spyLocked.current = false;
      },
      onInterrupt: () => {
        spyLocked.current = false;
      },
    });
  }, []);

  const goToCategory = useCallback(
    (id: number) => {
      if (!categories.some((category) => category.id === id)) return;
      setActiveCategory(id);
      if (isSearching) {
        pendingScroll.current = id;
        setQueryState("");
        return;
      }
      scrollToSection(id);
    },
    [categories, isSearching, scrollToSection],
  );

  useEffect(() => {
    if (isSearching || pendingScroll.current === null) return;
    const id = pendingScroll.current;
    pendingScroll.current = null;
    const frame = requestAnimationFrame(() => scrollToSection(id));
    return () => cancelAnimationFrame(frame);
  }, [isSearching, scrollToSection]);

  const selected = useMemo(
    () => products.find((product) => product.id === selectedId) ?? null,
    [products, selectedId],
  );

  /** Prev/next walk the open product's own category, or the search results. */
  const navigationList = useMemo(() => {
    if (!selected) return [];
    if (isSearching) return results;
    return products.filter((product) => product.categoryId === selected.categoryId);
  }, [selected, isSearching, results, products]);

  const siblings = useMemo(() => {
    if (!selected || navigationList.length < 2) return null;
    const index = navigationList.findIndex((product) => product.id === selected.id);
    if (index === -1) return null;
    const total = navigationList.length;
    return {
      index,
      total,
      prev: navigationList[(index - 1 + total) % total],
      next: navigationList[(index + 1) % total],
    };
  }, [selected, navigationList]);

  const open = useCallback((product: PublicMenuProductView) => {
    setSelectedId(product.id);
  }, []);

  const close = useCallback(() => setSelectedId(null), []);

  const step = useCallback(
    (delta: 1 | -1) => {
      if (!siblings) return;
      setSelectedId(delta === 1 ? siblings.next.id : siblings.prev.id);
    },
    [siblings],
  );

  const value = useMemo<MenuContextValue>(
    () => ({
      categories,
      products,
      query,
      setQuery,
      isSearching,
      results,
      searchExpanded,
      setSearchExpanded,
      dismissSearch,
      activeCategory,
      syncCategory,
      goToCategory,
      registerSection,
      selected,
      siblings,
      open,
      close,
      step,
    }),
    [
      categories,
      products,
      query,
      setQuery,
      isSearching,
      results,
      searchExpanded,
      dismissSearch,
      activeCategory,
      syncCategory,
      goToCategory,
      registerSection,
      selected,
      siblings,
      open,
      close,
      step,
    ],
  );

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenu(): MenuContextValue {
  const context = useContext(MenuContext);
  if (!context) throw new Error("useMenu must be used inside <MenuProvider>");
  return context;
}
