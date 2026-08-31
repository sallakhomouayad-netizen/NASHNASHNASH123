// Backend-only compatibility identifiers satisfy bilingual DTO requirements and must never be surfaced in Admin UI.
export const BACKEND_COMPATIBILITY_PREFIX = "Abd AL Rahman";
export const BACKEND_NAME_MAX_LENGTH = 150;

const SEPARATOR = " - ";
const HASH_HEX_LENGTH = 16;
const FNV_PRIME = 0x01000193;
const FIRST_OFFSET = 0x811c9dc5;
const SECOND_OFFSET = 0x9e3779b9;

export function createCategoryCompatibilityName(englishName: string): string {
  return buildCompatibilityName("category", englishName);
}

export function createIngredientCompatibilityName(englishName: string): string {
  return buildCompatibilityName("ingredient", englishName);
}

export function createProductCompatibilityName(englishName: string, categoryId: number): string {
  if (!Number.isInteger(categoryId) || categoryId < 1) {
    throw new TypeError("Product category ID must be a positive integer.");
  }

  return buildCompatibilityName(`product|${categoryId}`, englishName);
}

export function hasValidBackendCompatibilityName(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= BACKEND_NAME_MAX_LENGTH;
}

function buildCompatibilityName(entitySeed: string, englishName: string): string {
  const normalizedName = normalizeCompatibilityInput(englishName);
  const fullSeed = `${entitySeed}|${normalizedName}`;
  const suffix = deterministicSuffix(fullSeed);
  const maxFragmentLength =
    BACKEND_NAME_MAX_LENGTH -
    BACKEND_COMPATIBILITY_PREFIX.length -
    SEPARATOR.length * 2 -
    HASH_HEX_LENGTH;
  const fragment = truncateUtf16Safely(normalizedName, maxFragmentLength);
  const result = `${BACKEND_COMPATIBILITY_PREFIX}${SEPARATOR}${fragment}${SEPARATOR}${suffix}`;

  if (result.length > BACKEND_NAME_MAX_LENGTH) {
    throw new Error("Generated backend compatibility name exceeds the backend limit.");
  }

  return result;
}

function normalizeCompatibilityInput(value: string): string {
  if (typeof value !== "string") {
    throw new TypeError("English name must be a string.");
  }

  const normalized = value.normalize("NFC").trim().replace(/\s+/gu, " ");
  if (normalized.length === 0) {
    throw new TypeError("English name must not be empty.");
  }

  return normalized;
}

function deterministicSuffix(value: string): string {
  const first = fnv1a32(value, FIRST_OFFSET);
  const second = fnv1a32(`nash|${value}`, SECOND_OFFSET);
  return `${toHex32(first)}${toHex32(second)}`;
}

function fnv1a32(value: string, offset: number): number {
  let hash = offset >>> 0;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash;
}

function toHex32(value: number): string {
  return value.toString(16).padStart(8, "0");
}

function truncateUtf16Safely(value: string, maxLength: number): string {
  const truncated = value.slice(0, maxLength);
  if (truncated.length === 0) {
    return truncated;
  }

  const lastCodeUnit = truncated.charCodeAt(truncated.length - 1);
  return lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff
    ? truncated.slice(0, -1)
    : truncated;
}
