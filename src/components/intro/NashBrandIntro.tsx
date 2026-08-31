"use client";

import { useRef } from "react";
import { IntroBrandLockup } from "@/components/intro/IntroBrandLockup";
import { useNashIntroTimeline } from "@/components/intro/useNashIntroTimeline";

/** Fine fractal noise, inline so it costs no request and no library. */
const DITHER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E";

/**
 * Nash brand intro — a layer, not a route.
 *
 * The menu is already rendered and laid out underneath (SSR, SEO- and no-JS-safe);
 * this overlay simply covers it, reveals the Nash mark, hands that mark over to
 * the real header logo, then lifts away. One continuous composition, one
 * document, no navigation.
 *
 * It is rendered by <NashIntroProvider>, which owns whether a run exists and
 * keys each run so every play is a fresh mount. Mounting is all this component
 * needs to know: it plays once and reports completion through `onFinished`.
 *
 * The art direction is a deliberate contrast, not a second palette: the curtain
 * is `--color-intro-surface`, Nash's own olive folded into Nash's own ink, so
 * the moment reads as an intimate dark room that opens into the warm cream
 * bakery. Behind the mark sits one restrained olive illumination — light and
 * depth, not decoration — and nothing else. The wordmark is the hero.
 */
export function NashBrandIntro({ onFinished }: { onFinished: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const markLayer = useRef<HTMLDivElement>(null);
  const wordmark = useRef<HTMLSpanElement>(null);
  const sweep = useRef<HTMLSpanElement>(null);
  const chrome = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);

  const { finish } = useNashIntroTimeline({
    refs: { root, curtain, markLayer, wordmark, sweep, chrome, skip },
    onFinished,
  });

  return (
    <>
      {/* Only JavaScript can lift the curtain, so without it there must be no
          curtain. The menu underneath is fully server-rendered and usable. */}
      <noscript>
        <style
          dangerouslySetInnerHTML={{
            __html:
              "[data-nash-intro]{display:none!important}" +
              // Unlayered, so it beats the layered canvas rule: with no curtain
              // to match, the scrollbar gutter must stay the page's cream.
              "html:has([data-nash-intro]){background-color:var(--color-cream)}",
          }}
        />
      </noscript>

      <div
        ref={root}
        data-nash-intro
        role="dialog"
        aria-modal="true"
        aria-label="Nash Artisanal Bakery"
        className="fixed inset-0 z-[100] overflow-hidden"
      >
        {/* The curtain, and the frame the mark is seen through.
            It lifts away at the end, and because it clips its contents the
            flying copy is wiped off exactly along the curtain's own edge —
            which is what turns the ivory-to-ink change into part of the reveal
            instead of a swap that has to be timed against it. */}
        <div ref={curtain} className="absolute inset-0 overflow-hidden bg-intro-surface">
          {/* Static illumination — no entrance tween, so the curtain looks
              identical before and after hydration. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                // Wide and weak on purpose. At a tighter radius the falloff
                // read as a drawn ellipse behind the mark; spread across most
                // of the frame it stops being a shape and becomes the room's
                // light. The wordmark stays the only thing with an edge.
                "radial-gradient(62% 52% at 50% 44%, color-mix(in oklab, var(--color-olive) 16%, transparent), transparent 82%)",
            }}
          />
          {/* Dither, not texture. A very dark, very wide gradient only has a
              handful of 8-bit steps to cross the frame with, and it contoured
              into visible concentric rings. A few percent of fine noise pushes
              each pixel across the step boundary and the rings disappear; at
              this strength it is not perceptible as grain.

              Composited plainly rather than with `mix-blend-mode`: a blended
              child makes the curtain a blending group, which cost four dropped
              frames on the lift because the whole gradient had to be re-blended
              every frame instead of the layer simply being moved. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.05]"
            style={{ backgroundImage: `url("${DITHER}")`, backgroundSize: "120px 120px" }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-champagne/15"
          />

          {/* Mark layer. It lives inside the curtain so the curtain can clip
              it, and is given the exact opposite of the curtain's travel, so
              on screen it does not move at all while the paper slides away
              from behind it. */}
          <div
            ref={markLayer}
            className="pointer-events-none absolute inset-0 grid place-items-center"
          >
            <IntroBrandLockup wordmarkRef={wordmark} sweepRef={sweep} />
          </div>
        </div>

        <div
          ref={chrome}
          className="absolute inset-x-0 bottom-[max(1.75rem,env(safe-area-inset-bottom))] flex justify-center"
        >
          <button
            ref={skip}
            type="button"
            onClick={finish}
            className="nash-label rounded-full border border-champagne/25 px-5 py-2 text-champagne/80 transition-colors duration-300 hover:border-champagne/55 hover:text-champagne"
          >
            Skip
          </button>
        </div>
      </div>
    </>
  );
}
