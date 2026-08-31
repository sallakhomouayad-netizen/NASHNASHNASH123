const VALID_PRICE = /^\d+(?:\.\d{1,2})?$/u;

/**
 * Adds thousands separators without converting exact backend decimal text to a
 * JavaScript number. Fractional precision is preserved exactly as supplied.
 */
export function formatPublicMenuPrice(price: string): string {
  if (typeof price !== "string" || !VALID_PRICE.test(price)) {
    throw new TypeError("Public Menu price must be valid decimal text.");
  }

  const [integerPart, fractionPart] = price.split(".");
  const groupedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/gu, ",");
  const formatted =
    fractionPart === undefined
      ? groupedInteger
      : `${groupedInteger}.${fractionPart}`;

  return `${formatted} S.P`;
}
