export type CategoryId =
  | "croissant"
  | "ice-cream"
  | "cookie"
  | "cupcake"
  | "ice-tea"
  | "cake"
  | "bread"
  | "donut"
  | "coffee";

/** Keys of the line-art icon set in `components/icons/CategoryIcon`. */
export type CategoryIconName = CategoryId;

export interface Category {
  id: CategoryId;
  /** Display name, rendered uppercase by the UI. */
  name: string;
  icon: CategoryIconName;
  /** One-line editorial line used above each product section. */
  blurb: string;
}

export interface ProductImage {
  src: string;
  /** Intrinsic size of the asset, required by `next/image`. */
  width: number;
  height: number;
  alt: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  categoryId: CategoryId;
  /** Minor-unit-free amount in Syrian pounds; formatted by `formatPrice`. */
  price: number;
  description: string;
  ingredients: string[];
  image: ProductImage;
}
