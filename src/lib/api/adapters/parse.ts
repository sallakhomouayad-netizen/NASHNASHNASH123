/**
 * Response parsing primitives shared by every feature adapter.
 *
 * Backend responses are treated as untrusted input: each adapter asserts the
 * shape the OpenAPI contract promises, so a contract drift surfaces as a clear
 * protocol failure rather than as `undefined` leaking into the UI.
 */

const DATE_TIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/u;

/** Contract: "Non-negative decimal value with at most two decimal places." */
const DECIMAL_STRING_PATTERN = /^\d+(?:\.\d{1,2})?$/u;

export function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

export function readString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new TypeError(`${label} must be a string.`);
  }
  return value;
}

export function readNullableString(value: unknown, label: string): string | null {
  return value === null ? null : readString(value, label);
}

export function readBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new TypeError(`${label} must be a boolean.`);
  }
  return value;
}

export function readPositiveSafeInteger(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || (value as number) <= 0) {
    throw new TypeError(`${label} must be a positive safe integer.`);
  }
  return value as number;
}

export function readFiniteNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
  return value;
}

export function readDateTime(value: unknown, label: string): string {
  if (
    typeof value !== "string" ||
    !DATE_TIME_PATTERN.test(value) ||
    !Number.isFinite(Date.parse(value))
  ) {
    throw new TypeError(`${label} must be a valid date-time string.`);
  }
  return value;
}

/**
 * Product and Category prices stay strings end to end. Parsing to a number and
 * re-serializing would silently change `"12.50"` into `12.5` and break the
 * backend's decimal-string contract.
 */
export function readDecimalString(value: unknown, label: string): string {
  if (typeof value !== "string" || !DECIMAL_STRING_PATTERN.test(value)) {
    throw new TypeError(`${label} must be a non-negative decimal string.`);
  }
  return value;
}

export function isDecimalString(value: string): boolean {
  return DECIMAL_STRING_PATTERN.test(value);
}

/**
 * Only `http:` and `https:` are accepted. This is the frontend guard against
 * `javascript:`, `data:` and credential-bearing URLs reaching an `img` element,
 * independently of what the backend claims to have stored.
 */
export function isAbsoluteHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.hostname.length > 0 &&
      url.username.length === 0 &&
      url.password.length === 0
    );
  } catch {
    return false;
  }
}

export function readHttpUrl(value: unknown, label: string): string {
  if (typeof value !== "string" || !isAbsoluteHttpUrl(value)) {
    throw new TypeError(`${label} must be an absolute HTTP(S) URL.`);
  }
  return value;
}

export function readNullableHttpUrl(value: unknown, label: string): string | null {
  if (value === null) {
    return null;
  }
  if (typeof value !== "string" || !isAbsoluteHttpUrl(value)) {
    throw new TypeError(`${label} must be an absolute HTTP(S) URL or null.`);
  }
  return value;
}

export function readArray(value: unknown, label: string): readonly unknown[] {
  if (!Array.isArray(value)) {
    throw new TypeError(`${label} must be an array.`);
  }
  return value;
}
