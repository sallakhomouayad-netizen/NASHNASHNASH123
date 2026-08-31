const BACKEND_ONLY_NAME_CONFLICT_CODES = new Set([
  "CATEGORY_ARABIC_NAME_ALREADY_EXISTS",
  "INGREDIENT_ARABIC_NAME_ALREADY_EXISTS",
  "PRODUCT_ARABIC_NAME_ALREADY_EXISTS",
]);

export const BACKEND_ONLY_NAME_CONFLICT_MESSAGE =
  "This item conflicts with existing internal data. Try a different English name. If the problem continues, contact support.";

export function mapBackendOnlyNameConflict(code: string | undefined): string | undefined {
  return code && BACKEND_ONLY_NAME_CONFLICT_CODES.has(code)
    ? BACKEND_ONLY_NAME_CONFLICT_MESSAGE
    : undefined;
}
