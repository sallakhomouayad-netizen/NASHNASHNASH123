/** The backend's own cookie name, per `components.securitySchemes.refresh-cookie`. */
export const BACKEND_REFRESH_COOKIE_NAME = "e_menu_refresh_token";

/**
 * The relay's own cookie. Named distinctly from the backend cookie so that a
 * stray value can never be mistaken for the other side's, and scoped to the
 * relay path so it is never attached to any other same-origin request.
 */
export const RELAY_REFRESH_COOKIE_NAME = "nash_admin_refresh";
export const RELAY_REFRESH_COOKIE_PATH = "/api/auth";

/** Browsers cap persistent cookies at 400 days; clamp rather than trust input. */
const MAX_COOKIE_AGE_SECONDS = 400 * 24 * 60 * 60;

/**
 * RFC 6265 cookie-octet: `%x21 / %x23-2B / %x2D-3A / %x3C-5B / %x5D-7E`, which
 * excludes control characters, whitespace, `"`, `,`, `;` and `\`.
 */
const COOKIE_VALUE_PATTERN = /^[\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]+$/u;

export interface RefreshCookieSnapshot {
  readonly value: string;
  /** Lifetime in seconds, when the backend supplied one. */
  readonly maxAgeSeconds?: number;
}

/**
 * Extracts the backend refresh token from raw `Set-Cookie` header lines.
 *
 * Returns `undefined` for a missing, empty or non-conforming value, so callers
 * fail closed instead of forwarding something a browser would reject anyway.
 */
export function readBackendRefreshCookie(
  setCookieHeaders: readonly string[],
  now: number = Date.now(),
): RefreshCookieSnapshot | undefined {
  for (const header of setCookieHeaders) {
    if (typeof header !== "string") {
      continue;
    }

    const segments = header.split(";");
    const pair = segments[0] ?? "";
    const separatorIndex = pair.indexOf("=");
    if (separatorIndex <= 0) {
      continue;
    }

    if (pair.slice(0, separatorIndex).trim() !== BACKEND_REFRESH_COOKIE_NAME) {
      continue;
    }

    const value = pair.slice(separatorIndex + 1).trim();
    if (value.length === 0 || !COOKIE_VALUE_PATTERN.test(value)) {
      // An empty value is the backend clearing the cookie, not a usable token.
      return undefined;
    }

    const maxAgeSeconds = readLifetimeSeconds(segments.slice(1), now);
    return maxAgeSeconds === undefined ? { value } : { value, maxAgeSeconds };
  }

  return undefined;
}

export interface RelayCookieOptions {
  /** Set the `Secure` attribute. Driven by the incoming request's scheme. */
  readonly secure: boolean;
}

export function serializeRelayRefreshCookie(
  snapshot: RefreshCookieSnapshot,
  options: RelayCookieOptions,
): string {
  if (!COOKIE_VALUE_PATTERN.test(snapshot.value)) {
    throw new TypeError("Refresh cookie value is not a valid cookie octet string.");
  }

  const attributes = [
    `${RELAY_REFRESH_COOKIE_NAME}=${snapshot.value}`,
    `Path=${RELAY_REFRESH_COOKIE_PATH}`,
    "HttpOnly",
    "SameSite=Lax",
  ];

  if (snapshot.maxAgeSeconds !== undefined) {
    attributes.push(`Max-Age=${snapshot.maxAgeSeconds}`);
  }

  if (options.secure) {
    attributes.push("Secure");
  }

  return attributes.join("; ");
}

export function serializeClearedRelayRefreshCookie(options: RelayCookieOptions): string {
  const attributes = [
    `${RELAY_REFRESH_COOKIE_NAME}=`,
    `Path=${RELAY_REFRESH_COOKIE_PATH}`,
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];

  if (options.secure) {
    attributes.push("Secure");
  }

  return attributes.join("; ");
}

function readLifetimeSeconds(
  attributeSegments: readonly string[],
  now: number,
): number | undefined {
  let expiresSeconds: number | undefined;

  for (const segment of attributeSegments) {
    const separatorIndex = segment.indexOf("=");
    if (separatorIndex <= 0) {
      continue;
    }

    const name = segment.slice(0, separatorIndex).trim().toLowerCase();
    const value = segment.slice(separatorIndex + 1).trim();

    // Max-Age wins over Expires per RFC 6265 §5.3.
    if (name === "max-age") {
      if (!/^-?\d+$/u.test(value)) {
        continue;
      }
      return clampLifetime(Number(value));
    }

    if (name === "expires" && expiresSeconds === undefined) {
      const parsed = Date.parse(value);
      if (Number.isFinite(parsed)) {
        expiresSeconds = clampLifetime(Math.floor((parsed - now) / 1000));
      }
    }
  }

  return expiresSeconds;
}

function clampLifetime(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return 0;
  }
  return Math.min(Math.floor(seconds), MAX_COOKIE_AGE_SECONDS);
}
