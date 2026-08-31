import { isDecimalString } from "../../../lib/api/adapters/parse";

/**
 * The backend contract for Product `price` is: *"Non-negative decimal value with
 * at most two decimal places"*, transported as a JSON **string**.
 *
 * Everything here operates on strings. There is deliberately no `Number`
 * conversion anywhere in the write path, because `Number("12.50")` followed by
 * re-serialization produces `12.5` and silently changes the value the backend
 * stored.
 */
export const PRODUCT_PRICE_MAX_LENGTH = 12;

/** What a user may type: allows a trailing separator mid-entry. */
const PRICE_INPUT_PATTERN = /^\d*(?:\.\d{0,2})?$/u;

/** Rejects keystrokes that could never become a valid price. */
export function isAllowedPriceInput(value: string): boolean {
  return value.length <= PRODUCT_PRICE_MAX_LENGTH && PRICE_INPUT_PATTERN.test(value);
}

/**
 * Normalizes user input into the exact wire format, without arithmetic:
 * strips a trailing separator and any leading zero padding, and guarantees a
 * digit before the decimal point.
 */
export function normalizePriceForTransport(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }

  const withoutTrailingDot = trimmed.endsWith(".") ? trimmed.slice(0, -1) : trimmed;

  // `split(".", 2)` would silently truncate "1.2.3" to "1.2", turning a typo
  // into a different, valid-looking price. Reject rather than reinterpret.
  const segments = withoutTrailingDot.split(".");
  if (segments.length > 2) {
    return undefined;
  }

  const [wholePart = "", fractionPart] = segments;

  if (!/^\d+$/u.test(wholePart) || (fractionPart !== undefined && !/^\d{1,2}$/u.test(fractionPart))) {
    return undefined;
  }

  // Strip leading zeros by string surgery, never via Number().
  const normalizedWhole = wholePart.replace(/^0+(?=\d)/u, "");
  const candidate =
    fractionPart === undefined ? normalizedWhole : `${normalizedWhole}.${fractionPart}`;

  return isDecimalString(candidate) ? candidate : undefined;
}

export function validatePriceInput(value: string): string | undefined {
  if (value.trim().length === 0) {
    return "Price is required.";
  }
  return normalizePriceForTransport(value) === undefined
    ? "Enter a non-negative price with at most two decimal places."
    : undefined;
}

/**
 * Display formatting for list and detail screens. Operates on the decimal string
 * and never mutates the transported value.
 */
export function formatPriceForDisplay(price: string): string {
  const [wholePart = "0", fractionPart = ""] = price.split(".", 2);
  const grouped = wholePart.replace(/\B(?=(\d{3})+(?!\d))/gu, ",");
  return `${grouped}.${fractionPart.padEnd(2, "0").slice(0, 2)}`;
}
