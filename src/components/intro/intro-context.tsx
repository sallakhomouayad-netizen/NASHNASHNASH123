"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { NashBrandIntro } from "@/components/intro/NashBrandIntro";

type NashIntroController = {
  /** Play the brand intro again in place. Ignored while a run is on screen. */
  replay: () => void;
};

const NashIntroContext = createContext<NashIntroController | null>(null);

/**
 * Owns *when* the intro exists. The intro itself still owns how it plays.
 *
 * Policy: it plays on every load. The initial run id is set rather than null, so
 * the overlay is part of the server-rendered first paint on every request — a
 * real refresh (F5, Ctrl+R, reopening the site) always plays it, and the menu is
 * never visible before the curtain. No cookie, no session marker, nothing to
 * read: the route is fully static again.
 *
 * Replay safety comes from the run id keying the overlay. Each play is a fresh
 * mount, and React unmounts the previous one first, which runs the timeline
 * hook's cleanup — timeline killed, scroll and `inert` released, header mark
 * restored. A new run therefore starts against clean DOM with no inline
 * transforms, so duplicate timelines, stale transforms, stuck overlays and
 * leaked scroll locks are impossible by construction rather than by teardown
 * code that has to remember everything.
 */
export function NashIntroProvider({ children }: { children: ReactNode }) {
  const [run, setRun] = useState<number | null>(1);
  const nextRun = useRef(2);

  const replay = useCallback(() => {
    // Already playing: swallow the click rather than restart mid-flight.
    if (run !== null) return;
    // The handoff lands on the real header mark, so that mark has to be on
    // screen. Jump rather than smooth-scroll, so the page is settled long
    // before the flight measures geometry.
    window.scrollTo({ top: 0, behavior: "auto" });
    setRun(nextRun.current++);
  }, [run]);

  const finish = useCallback(() => setRun(null), []);

  const controller = useMemo(() => ({ replay }), [replay]);

  return (
    <NashIntroContext.Provider value={controller}>
      {children}
      {/* Last sibling: the intro sits above the page and above the product
          panel while it plays, and leaves the tree entirely afterwards so
          nothing stays stacked over the menu. */}
      {run !== null && <NashBrandIntro key={run} onFinished={finish} />}
    </NashIntroContext.Provider>
  );
}

export function useNashIntro(): NashIntroController {
  const controller = useContext(NashIntroContext);
  if (!controller) {
    throw new Error("useNashIntro must be used inside <NashIntroProvider>");
  }
  return controller;
}
