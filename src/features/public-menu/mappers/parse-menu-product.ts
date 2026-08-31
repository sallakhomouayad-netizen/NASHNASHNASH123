import {
  asRecord,
  readArray,
  readDecimalString,
  readHttpUrl,
  readNullableString,
  readPositiveSafeInteger,
  readString,
} from "../../../lib/api/adapters/parse";
import type { PublicMenuProductDto } from "../api/public-menu-dto";
import { parseMenuIngredientArray } from "./parse-menu-ingredient";

export function parseMenuProduct(value: unknown): PublicMenuProductDto {
  const record = asRecord(value, "Public Menu Product");

  return {
    id: readPositiveSafeInteger(record.id, "Public Menu Product id"),
    categoryId: readPositiveSafeInteger(
      record.categoryId,
      "Public Menu Product categoryId",
    ),
    name: readString(record.name, "Public Menu Product name"),
    description: readNullableString(
      record.description,
      "Public Menu Product description",
    ),
    price: readDecimalString(record.price, "Public Menu Product price"),
    image: readHttpUrl(record.image, "Public Menu Product image"),
    ingredients: parseMenuIngredientArray(record.ingredients),
  };
}

export function parseMenuProductArray(
  value: unknown,
): readonly PublicMenuProductDto[] {
  return readArray(value, "Public Menu Products").map(parseMenuProduct);
}
