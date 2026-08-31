/**
 * Primitives shared by every Admin list screen. Each feature keeps its own thin
 * state module on top of these so its page-size options, search parameter name
 * and defaults stay explicit and independently testable.
 */

export interface SearchParamsReader {
  get(name: string): string | null;
}

/** Backend contract: `pageSize` is 1..100 on every list endpoint. */
export const MAX_BACKEND_PAGE_SIZE = 100;

/** Backend contract: every `search` / `q` parameter is `maxLength: 150`. */
export const MAX_BACKEND_SEARCH_LENGTH = 150;

export function parsePageNumber(value: string | null, fallback = 1): number {
  if (value === null || !/^\d+$/u.test(value)) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : fallback;
}

export function parseAllowedPageSize(
  value: string | null,
  allowed: readonly number[],
  fallback: number,
): number {
  const parsed = parsePageNumber(value, fallback);
  return allowed.includes(parsed) ? parsed : fallback;
}

export function coerceAllowedPageSize(
  value: number,
  allowed: readonly number[],
  fallback: number,
): number {
  return allowed.includes(value) ? value : fallback;
}

export function normalizeSearchText(
  value: string | null | undefined,
  maxLength: number = MAX_BACKEND_SEARCH_LENGTH,
): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed.slice(0, maxLength);
}

export function clampPage(page: number): number {
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

/**
 * Asserts a pagination value before it reaches the wire. Feature API clients call
 * this so a programming error surfaces locally instead of as a backend 400.
 */
export function assertPaginationValue(
  value: number,
  label: string,
  minimum: number,
  maximum: number,
): number {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new TypeError(
      `${label} must be a safe integer between ${minimum} and ${maximum}.`,
    );
  }
  return value;
}

export function assertResourceId(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new TypeError(`${label} must be a positive safe integer.`);
  }
  return value;
}

export function assertSearchLength(
  value: string | undefined,
  label: string,
  maxLength: number = MAX_BACKEND_SEARCH_LENGTH,
): string | undefined {
  if (value !== undefined && value.length > maxLength) {
    throw new TypeError(`${label} must not exceed ${maxLength} characters.`);
  }
  return value;
}
