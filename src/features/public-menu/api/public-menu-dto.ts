/**
 * Evidence-backed wire DTOs for the unauthenticated Public Menu API.
 *
 * Nullable text/media shapes are resolved from the owner-supplied backend
 * integration note plus the repository backend contract matrix and OpenAPI
 * nullable flags. The OpenAPI `object` emission is treated as generator drift,
 * not as permission to accept arbitrary objects.
 *
 * These types are deliberately separate from the current hardcoded Public UI
 * models and from Admin DTOs. External JSON is still parsed from `unknown`
 * before it is allowed to satisfy these interfaces.
 */
export type PublicMenuLanguage = "en" | "ar";

export interface PublicMenuCategoryDto {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly sortAt: number;
  readonly image: string | null;
}

export interface PublicMenuIngredientDto {
  readonly id: number;
  readonly name: string;
}

export interface PublicMenuProductDto {
  readonly id: number;
  readonly categoryId: number;
  readonly name: string;
  readonly description: string | null;
  /** Currency-less backend decimal text. Never coerce to a JavaScript number. */
  readonly price: string;
  readonly image: string;
  readonly ingredients: readonly PublicMenuIngredientDto[];
}
