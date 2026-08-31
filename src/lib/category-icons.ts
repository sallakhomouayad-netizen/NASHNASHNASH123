import type { CategoryIconName } from "@/lib/types";

/**
 * Category icon registry — the single place where a category is bound to its
 * artwork. Swapping or adding an icon is a one-line change here; no navigation
 * or layout code knows anything about assets.
 *
 * ── Mapping note ────────────────────────────────────────────────────────────
 * The supplied exports are named after the *label positions* in the Figma mock
 * rather than the categories they draw (and that mock repeats "ICE CREAM"
 * twice), so the filenames do not describe their contents:
 *
 *   croissant.svg   → layered cake slice
 *   ice-cream.svg   → cupcake
 *   ice-tea.svg     → cookie
 *   cookie.svg      → ice cream sundae
 *   Group (6).svg   → croissant   (no cupcake.svg was supplied)
 *
 * They are bound below by what they actually draw, so every label shows the
 * right picture and all five files are used. To follow the filenames instead,
 * change only the `src` values in this object.
 */

export interface CategoryIconAsset {
  /** Supplied Figma export. Omitted → the temporary line icon is drawn. */
  src?: string;
  /**
   * Optical normalisation. The exports carry different amounts of internal
   * padding and mix solid with outlined artwork, so one CSS size renders them
   * at visibly different weights. This trims that difference without touching
   * the artwork itself. 1 = as exported.
   */
  scale?: number;
}

export const categoryIcons: Record<CategoryIconName, CategoryIconAsset> = {
  // Supplied Figma artwork
  croissant: { src: "/brand/categories/Group (6).svg", scale: 1.06 },
  "ice-cream": { src: "/brand/categories/cookie.svg", scale: 1.1 },
  cookie: { src: "/brand/categories/ice-tea.svg", scale: 1.02 },
  cupcake: { src: "/brand/categories/ice-cream.svg", scale: 0.94 },
  cake: { src: "/brand/categories/croissant.svg", scale: 0.92 },

  // Awaiting Figma exports — temporary line icons (see CategoryIcon).
  // The 1.3 factor matches their optical weight to the supplied artwork, which
  // fills its viewBox more tightly than the placeholder grid does.
  "ice-tea": { scale: 1.3 },
  bread: { scale: 1.3 },
  donut: { scale: 1.3 },
  coffee: { scale: 1.3 },
};
