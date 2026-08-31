import {
  asRecord,
  readArray,
  readPositiveSafeInteger,
  readString,
} from "../../../lib/api/adapters/parse";
import type { PublicMenuIngredientDto } from "../api/public-menu-dto";

export function parseMenuIngredient(value: unknown): PublicMenuIngredientDto {
  const record = asRecord(value, "Public Menu Ingredient");

  return {
    id: readPositiveSafeInteger(record.id, "Public Menu Ingredient id"),
    name: readString(record.name, "Public Menu Ingredient name"),
  };
}

export function parseMenuIngredientArray(
  value: unknown,
): readonly PublicMenuIngredientDto[] {
  return readArray(value, "Public Menu Ingredients").map(parseMenuIngredient);
}
