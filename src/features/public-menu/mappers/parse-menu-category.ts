import {
  asRecord,
  readArray,
  readFiniteNumber,
  readNullableHttpUrl,
  readNullableString,
  readPositiveSafeInteger,
  readString,
} from "../../../lib/api/adapters/parse";
import type { PublicMenuCategoryDto } from "../api/public-menu-dto";

export function parseMenuCategory(value: unknown): PublicMenuCategoryDto {
  const record = asRecord(value, "Public Menu Category");

  return {
    id: readPositiveSafeInteger(record.id, "Public Menu Category id"),
    name: readString(record.name, "Public Menu Category name"),
    description: readNullableString(
      record.description,
      "Public Menu Category description",
    ),
    sortAt: readFiniteNumber(record.sortAt, "Public Menu Category sortAt"),
    image: readNullableHttpUrl(record.image, "Public Menu Category image"),
  };
}

export function parseMenuCategoryArray(
  value: unknown,
): readonly PublicMenuCategoryDto[] {
  return readArray(value, "Public Menu Categories").map(parseMenuCategory);
}
