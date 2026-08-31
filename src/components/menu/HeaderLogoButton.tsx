"use client";

import { NashMark } from "@/components/brand/NashMark";
import { useNashIntro } from "@/components/intro/intro-context";

/**
 * The header mark, and the control that replays the brand intro.
 *
 * NASH only — the intro is where EST. 2018 and ARTISANAL BAKERY belong, and
 * they are never carried into the header. The mark is the `wordmark` band of
 * the one brand asset (see NashMark), so it is the real lettering, ink-coloured
 * for the cream page, and the exact same element the intro's copy lands on.
 *
 * A real <button>, so Enter/Space activation, the focus ring (the global
 * `:focus-visible` rule) and the disabled-while-inert behaviour all come from
 * the platform instead of being re-implemented on a clickable div. It replays
 * the existing GSAP intro in place: no route change, no reload, the menu stays
 * mounted underneath the whole time. Repeat clicks during a run are swallowed
 * by the provider.
 *
 * The two spans are the intro's handoff contract and keep their exact geometry:
 * `-logo` is the box the flight measures — its rect is the mark's rect — and
 * `-face` is the only element the hover/focus interaction transforms, so the
 * measured box itself never moves.
 *
 * The mark is decorative here because the button carries the accessible name;
 * the brand name still reaches assistive tech through the page <h1>, the
 * document title and the menu's structured data.
 */
export function HeaderLogoButton() {
  const { replay } = useNashIntro();

  return (
    <button
      type="button"
      onClick={replay}
      aria-label="Replay Nash intro"
      className="cursor-pointer rounded-sm text-ink"
    >
      <span data-nash-header-logo className="relative flex">
        <span data-nash-header-face className="flex">
          <NashMark band="wordmark" sweep className="w-[7.5rem] lg:w-[9.5rem]" />
        </span>
      </span>
    </button>
  );
}
