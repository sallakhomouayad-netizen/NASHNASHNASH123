import type { IngredientListItem } from "../../ingredients/model/ingredient";

/**
 * How many Ingredient chips a catalogue row shows before the rest collapse
 * into a single `+N` control.
 *
 * The catalogue table is scanned horizontally, so a row must cost the same
 * height whether a Product has two Ingredients or twenty. Two chips plus the
 * control is the widest set the Ingredients column fits without shrinking the
 * chips into unreadable stubs.
 */
export const MAX_VISIBLE_ROW_INGREDIENTS = 2;

export interface RowIngredientSummary {
  /** The Ingredients rendered as chips, in the order the backend returned. */
  readonly visible: readonly IngredientListItem[];
  /** The Ingredients folded behind `+N`; empty when nothing was folded. */
  readonly hidden: readonly IngredientListItem[];
}

/**
 * Splits a Product's Ingredients into the chips a row shows and the ones it
 * folds away. Purely presentational: order, names and identities are passed
 * through untouched, and nothing is deduplicated or sorted.
 */
export function summarizeRowIngredients(
  ingredients: readonly IngredientListItem[],
  maxVisible: number = MAX_VISIBLE_ROW_INGREDIENTS,
): RowIngredientSummary {
  const limit = Number.isFinite(maxVisible) ? Math.max(0, Math.trunc(maxVisible)) : 0;
  // A "+1" control is as wide as the chip it hides and tells the reader less,
  // so a single leftover Ingredient is shown rather than folded.
  const shown = ingredients.length === limit + 1 ? ingredients.length : limit;

  return {
    visible: ingredients.slice(0, shown),
    hidden: ingredients.slice(shown),
  };
}
