import type { CSSProperties } from "react";

/**
 * The Nash wordmark, addressed by band.
 *
 * Nash ships exactly one authoritative piece of brand artwork:
 * `/public/brand/nash-logo.png` — 670×315, pure black on transparency, holding
 * the full lockup. There is no separate NASH-only export, and the wordmark is
 * hand-drawn, so it is never re-drawn, traced or re-typed here.
 *
 * Instead the single asset is used as a MASK and windowed to one band at a
 * time. The numbers below are the artwork's own ink bounding boxes, measured
 * off the PNG's alpha channel, so every band is the real lettering at its real
 * proportions — nothing is invented, and the asset stays the one source of
 * truth. Masking (rather than drawing the PNG) is also what makes the mark
 * colourable — ivory on the dark intro, ink on the cream header — and what
 * confines the intro's light sweep to the inside of the letterforms.
 *
 * A dedicated NASH-only export from the brand owner would still be preferable:
 * it would drop the windowing maths and let the mark ship as vector artwork.
 */
export const NASH_ARTWORK = { width: 670, height: 315 } as const;

export type NashBandName = "wordmark" | "est" | "bakery";

/** Ink bounding boxes in artwork pixels. */
export const NASH_BANDS: Record<NashBandName, { x: number; y: number; w: number; h: number }> = {
  /** NASH — the only band that ever moves, and the only one the header shows. */
  wordmark: { x: 0, y: 94, w: 670, h: 127 },
  /** EST. 2018 — intro supporting copy. */
  est: { x: 243, y: 0, w: 185, h: 28 },
  /** ARTISANAL BAKERY — intro supporting copy. */
  bakery: { x: 147, y: 275, w: 376, h: 40 },
};

/**
 * Mask geometry for one band, as CSS custom properties.
 *
 * Scale the artwork so the band fills the box (`--band-size`), then slide it so
 * the band is the part on screen (`--band-pos`). Background-position percentages
 * are proportional — 0% aligns the artwork's leading edge with the box's, 100%
 * its trailing edge — so the offset is `origin / (artwork - band)`. When a band
 * spans the full artwork on an axis there is nothing to slide, and the
 * percentage is undefined; centre it.
 */
export function nashBandVars(name: NashBandName) {
  const band = NASH_BANDS[name];
  const slack = (total: number, size: number, origin: number) =>
    total === size ? "50%" : `${(origin / (total - size)) * 100}%`;

  return {
    aspectRatio: `${band.w} / ${band.h}`,
    "--band-size": `${(NASH_ARTWORK.width / band.w) * 100}% ${(NASH_ARTWORK.height / band.h) * 100}%`,
    "--band-pos": `${slack(NASH_ARTWORK.width, band.w, band.x)} ${slack(NASH_ARTWORK.height, band.h, band.y)}`,
  } as CSSProperties;
}

/**
 * Lockup metrics, expressed as a share of the NASH band's width so the intro
 * can rebuild the artwork's own composition at any size. Percentage widths and
 * percentage top margins both resolve against the containing block's width, so
 * one number per gap is enough and the lockup stays proportional on every
 * breakpoint without a single hand-picked spacing value.
 */
const unit = (px: number) => `${(px / NASH_BANDS.wordmark.w) * 100}%`;

export const NASH_LOCKUP = {
  estWidth: unit(NASH_BANDS.est.w),
  bakeryWidth: unit(NASH_BANDS.bakery.w),
  /** Ink-to-ink gaps, straight out of the artwork. */
  estGap: unit(NASH_BANDS.wordmark.y - (NASH_BANDS.est.y + NASH_BANDS.est.h)),
  bakeryGap: unit(NASH_BANDS.bakery.y - (NASH_BANDS.wordmark.y + NASH_BANDS.wordmark.h)),
} as const;
