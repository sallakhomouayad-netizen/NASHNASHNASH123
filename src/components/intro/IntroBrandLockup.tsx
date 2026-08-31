import type { RefObject } from "react";
import { NashMark } from "@/components/brand/NashMark";
import { NASH_LOCKUP } from "@/components/brand/nash-artwork";

/**
 * The intro's brand presentation: the full Nash lockup, assembled from three
 * separately addressable bands of the one brand asset.
 *
 *   EST. 2018        ← supporting, fades in and back out
 *   NASH             ← the shared element: rises, is swept, flies to the header
 *   ARTISANAL BAKERY ← supporting, fades in and back out
 *
 * Keeping the supporting copy out of the moving element is the whole point.
 * The header shows NASH and nothing else, so if the three lines travelled as
 * one picture the flight would have to shrink two lines out of existence
 * mid-air. Here they simply leave first, and what flies is already the header's
 * mark.
 *
 * Composition comes from the artwork itself: every width and gap is a share of
 * the NASH band's width (see NASH_LOCKUP), and percentage widths and percentage
 * top margins both resolve against this container's width. So the lockup is the
 * original spacing at any size, with no hand-picked values and nothing to
 * re-tune per breakpoint.
 *
 * Only the NASH box is transformed. Its layout position is its final, centred
 * one, which is what lets the handoff measure honest geometry — while the CSS
 * rise pose keeps it visibly below centre until the timeline settles it.
 */
export function IntroBrandLockup({
  wordmarkRef,
  sweepRef,
}: {
  wordmarkRef: RefObject<HTMLSpanElement | null>;
  sweepRef: RefObject<HTMLSpanElement | null>;
}) {
  return (
    <div className="flex w-[15rem] flex-col items-center text-cream sm:w-[20rem] lg:w-[26rem]">
      <NashMark band="est" supporting style={{ width: NASH_LOCKUP.estWidth }} />

      <NashMark
        band="wordmark"
        markRef={wordmarkRef}
        sweepRef={sweepRef}
        sweep
        introLogo
        style={{ width: "100%", marginTop: NASH_LOCKUP.estGap }}
      />

      <NashMark
        band="bakery"
        supporting
        style={{ width: NASH_LOCKUP.bakeryWidth, marginTop: NASH_LOCKUP.bakeryGap }}
      />
    </div>
  );
}
