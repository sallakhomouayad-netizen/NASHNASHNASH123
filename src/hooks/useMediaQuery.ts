"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Media query subscription built on `useSyncExternalStore`, so the browser is
 * the single source of truth and no state is written from an effect.
 *
 * Server and first hydration render report `false`; only layout that appears
 * after an interaction should depend on it.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );

  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query]);

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

/** Desktop breakpoint shared by the rail, the grid and the details layout. */
export const DESKTOP_QUERY = "(min-width: 1024px)";

export function useIsDesktop(): boolean {
  return useMediaQuery(DESKTOP_QUERY);
}

/**
 * Where the search field stops being a toggled overlay and becomes permanent
 * furniture. This is `md`, matching the `md:` classes on the field itself and
 * the `md:hidden` on the header toggle — the JS previously asked `lg`, so
 * between 768px and 1023px the field was always visible while the logic still
 * believed it was collapsible.
 */
export const INLINE_SEARCH_QUERY = "(min-width: 768px)";

export function useIsSearchInline(): boolean {
  return useMediaQuery(INLINE_SEARCH_QUERY);
}
