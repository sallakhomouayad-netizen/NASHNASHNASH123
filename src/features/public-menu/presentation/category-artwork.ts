export type KnownCategoryArtworkName =
  | "croissant"
  | "ice-cream"
  | "cookie"
  | "cupcake"
  | "ice-tea"
  | "cake"
  | "bread"
  | "donut"
  | "coffee";

export interface CategoryArtworkAsset {
  readonly src?: string;
  readonly scale?: number;
}

/** Existing NASH artwork. These keys are visual only, never Category identity. */
export const categoryArtworkAssets: Record<
  KnownCategoryArtworkName,
  CategoryArtworkAsset
> = {
  croissant: { src: "/brand/categories/Group (6).svg", scale: 1.06 },
  "ice-cream": { src: "/brand/categories/cookie.svg", scale: 1.1 },
  cookie: { src: "/brand/categories/ice-tea.svg", scale: 1.02 },
  cupcake: { src: "/brand/categories/ice-cream.svg", scale: 0.94 },
  cake: { src: "/brand/categories/croissant.svg", scale: 0.92 },
  "ice-tea": { scale: 1.3 },
  bread: { scale: 1.3 },
  donut: { scale: 1.3 },
  coffee: { scale: 1.3 },
};

const artworkByNormalizedName: Readonly<Record<string, KnownCategoryArtworkName>> = {
  croissant: "croissant",
  croissants: "croissant",
  "ice cream": "ice-cream",
  "ice creams": "ice-cream",
  cookie: "cookie",
  cookies: "cookie",
  cupcake: "cupcake",
  cupcakes: "cupcake",
  "ice tea": "ice-tea",
  "iced tea": "ice-tea",
  cake: "cake",
  cakes: "cake",
  bread: "bread",
  breads: "bread",
  donut: "donut",
  donuts: "donut",
  doughnut: "donut",
  doughnuts: "donut",
  coffee: "coffee",
  coffees: "coffee",
};

/**
 * Exact normalized name matching for visual fallback only. It deliberately
 * avoids fuzzy matching so an arbitrary backend Category is never assigned
 * misleading local artwork.
 */
export function resolveKnownCategoryArtwork(
  categoryName: string,
): KnownCategoryArtworkName | null {
  const normalized = categoryName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");

  return artworkByNormalizedName[normalized] ?? null;
}
