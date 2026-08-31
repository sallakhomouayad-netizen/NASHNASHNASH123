const INTERNAL_ORIGIN = "https://nash-admin.invalid";
const ENCODED_BACKSLASH = /%5c/iu;
const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/u;
const MAX_DECODE_PASSES = 8;

export const DEFAULT_AUTHENTICATED_PATH = "/admin";

export function resolveSafeReturnTo(
  candidate: string | null | undefined,
  fallback: string = DEFAULT_AUTHENTICATED_PATH,
): string {
  if (!isSafeInternalPath(fallback)) {
    throw new TypeError("The fallback redirect path must be a safe internal path.");
  }

  if (!candidate || !isSafeInternalPath(candidate)) {
    return fallback;
  }

  return normalizeInternalPath(candidate);
}

export function isSafeInternalPath(candidate: string): boolean {
  if (typeof candidate !== "string") {
    return false;
  }

  const value = candidate.trim();
  if (
    value.length === 0 ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    ENCODED_BACKSLASH.test(value) ||
    CONTROL_CHARACTER.test(value)
  ) {
    return false;
  }

  const decoded = decodeForSecurityCheck(value);
  if (
    decoded === undefined ||
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    CONTROL_CHARACTER.test(decoded)
  ) {
    return false;
  }

  try {
    const resolved = new URL(value, INTERNAL_ORIGIN);
    return (
      resolved.origin === INTERNAL_ORIGIN &&
      resolved.pathname.startsWith("/") &&
      !resolved.pathname.startsWith("//") &&
      !resolved.pathname.includes("\\")
    );
  } catch {
    return false;
  }
}

function normalizeInternalPath(value: string): string {
  const resolved = new URL(value.trim(), INTERNAL_ORIGIN);
  return `${resolved.pathname}${resolved.search}${resolved.hash}`;
}

function decodeForSecurityCheck(value: string): string | undefined {
  let decoded = value;

  for (let attempt = 0; attempt < MAX_DECODE_PASSES; attempt += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return undefined;
    }

    if (next === decoded) {
      return decoded;
    }
    decoded = next;
  }

  // Deeply nested encoding that has not stabilized is safer to reject than to
  // partially decode and accidentally miss a later redirect delimiter.
  return undefined;
}
