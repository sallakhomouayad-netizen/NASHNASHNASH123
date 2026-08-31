import type { CSSProperties, Ref } from "react";
import { nashBandVars, type NashBandName } from "@/components/brand/nash-artwork";

/**
 * One band of the Nash artwork, painted rather than drawn.
 *
 * The element has no image in it: it is a coloured surface wearing the brand
 * PNG as a mask (see `[data-nash-mark]` in globals.css). Three things follow,
 * and all three are why the mark is built this way:
 *
 * 1. It takes any colour — warm ivory on the dark intro, ink on the cream
 *    header — from one asset, so there is no second recoloured export to keep
 *    in sync and no visible switch when the intro hands the mark over.
 * 2. Anything painted inside it is clipped to the letterforms. That is exactly
 *    what `sweep` is: a wide gradient band that travels left to right *inside*
 *    NASH, never a rectangle crossing the page.
 * 3. Windowing to a band costs geometry, not artwork, so NASH can be shown on
 *    its own without EST. 2018 or ARTISANAL BAKERY ever being cropped out of a
 *    file.
 *
 * Sizing is the caller's job — pass a width; the band's own aspect ratio does
 * the rest, so the mark can never stretch. Purely decorative: the header button
 * carries the accessible name.
 */
export function NashMark({
  band,
  className = "",
  style,
  sweep = false,
  markRef,
  sweepRef,
  introLogo = false,
  supporting = false,
}: {
  band: NashBandName;
  className?: string;
  style?: CSSProperties;
  /** Adds the travelling light band. Clipped to the letterforms by the mask. */
  sweep?: boolean;
  markRef?: Ref<HTMLSpanElement>;
  sweepRef?: Ref<HTMLSpanElement>;
  /** Marks this copy as the intro's shared element (CSS rise pose + handoff). */
  introLogo?: boolean;
  /** Marks this copy as intro supporting copy (fades in, then back out). */
  supporting?: boolean;
}) {
  return (
    <span
      ref={markRef}
      data-nash-mark=""
      data-nash-intro-logo={introLogo ? "" : undefined}
      data-nash-supporting={supporting ? "" : undefined}
      aria-hidden="true"
      className={className}
      style={{ ...nashBandVars(band), ...style }}
    >
      {sweep && <span ref={sweepRef} data-nash-sweep="" />}
    </span>
  );
}
