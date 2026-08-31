"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export interface UnsavedChangesGuard {
  readonly dialogOpen: boolean;
  /** Navigate to `href`, or open the discard dialog first when dirty. */
  requestNavigation(href: string): void;
  /** Confirm discard and continue to the pending destination. */
  discard(): void;
  /** Dismiss the dialog and stay on the page. */
  stay(): void;
  /** Navigate immediately, bypassing the guard — for use after a real save. */
  navigateAfterSave(href: string): void;
}

/**
 * Protects genuinely unsaved edits.
 *
 * In-app exits are guarded explicitly by routing every leave action through
 * `requestNavigation`, rather than by patching Next.js router internals, which
 * §30 of the directive forbids. `beforeunload` covers real browser close and
 * reload, and is only registered while the form is actually dirty.
 */
export function useUnsavedChanges(dirty: boolean): UnsavedChangesGuard {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const pendingHrefRef = useRef<string | null>(null);
  const bypassRef = useRef(false);

  useEffect(() => {
    if (!dirty) {
      return;
    }

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (bypassRef.current) {
        return;
      }
      event.preventDefault();
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  const requestNavigation = useCallback(
    (href: string) => {
      if (!dirty) {
        router.push(href);
        return;
      }
      pendingHrefRef.current = href;
      setDialogOpen(true);
    },
    [dirty, router],
  );

  const discard = useCallback(() => {
    const href = pendingHrefRef.current;
    pendingHrefRef.current = null;
    bypassRef.current = true;
    setDialogOpen(false);
    if (href) {
      router.push(href);
    }
  }, [router]);

  const stay = useCallback(() => {
    pendingHrefRef.current = null;
    setDialogOpen(false);
  }, []);

  const navigateAfterSave = useCallback(
    (href: string) => {
      bypassRef.current = true;
      router.push(href);
    },
    [router],
  );

  return { dialogOpen, requestNavigation, discard, stay, navigateAfterSave };
}
