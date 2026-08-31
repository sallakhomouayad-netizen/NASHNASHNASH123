export const API_BASE_URL_ERROR = "API base URL is missing or invalid.";

const ROOT_RELATIVE_ORIGIN = "https://nash-api-base.invalid";
const ENCODED_BACKSLASH = /%5c/iu;

export interface ApiConfig {
  readonly baseUrl: string;
}

export function createApiConfig(baseUrl: string | undefined | null): ApiConfig {
  return { baseUrl: normalizeApiBaseUrl(baseUrl) };
}

export function normalizeApiBaseUrl(baseUrl: string | undefined | null): string {
  if (typeof baseUrl !== "string" || baseUrl.trim().length === 0) {
    throw new Error(API_BASE_URL_ERROR);
  }

  const candidate = baseUrl.trim();

  if (candidate.startsWith("//")) {
    throw new Error(API_BASE_URL_ERROR);
  }

  if (candidate.startsWith("/")) {
    if (candidate.includes("?") || candidate.includes("#")) {
      throw new Error(API_BASE_URL_ERROR);
    }

    const normalizedPath = collapseSlashes(trimTrailingSlashes(candidate));
    return normalizedPath || "/";
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(API_BASE_URL_ERROR);
  }

  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    parsed.username.length > 0 ||
    parsed.password.length > 0 ||
    parsed.search.length > 0 ||
    parsed.hash.length > 0
  ) {
    throw new Error(API_BASE_URL_ERROR);
  }

  const normalizedPath = collapseSlashes(trimTrailingSlashes(parsed.pathname));
  parsed.pathname = normalizedPath || "/";

  const normalized = parsed.toString();
  return normalized.endsWith("/") ? normalized.slice(0, -1) : normalized;
}

export function joinApiUrl(baseUrl: string, endpointPath: string): string {
  const normalizedBase = normalizeApiBaseUrl(baseUrl);

  if (typeof endpointPath !== "string") {
    throw new TypeError("API endpoint path must be a string.");
  }

  const endpoint = endpointPath.trim();
  if (endpoint.startsWith("http://") || endpoint.startsWith("https://") || endpoint.startsWith("//")) {
    throw new TypeError("API endpoint path must be relative to the configured base URL.");
  }

  if (endpoint.includes("?") || endpoint.includes("#")) {
    throw new TypeError("API endpoint path must not contain a query string or fragment.");
  }

  if (hasAmbiguousBackslash(endpoint)) {
    throw new TypeError("API endpoint path must not contain backslashes.");
  }

  const normalizedEndpoint = endpoint.replace(/^\/+/, "");
  if (normalizedEndpoint.length === 0) {
    return normalizedBase;
  }

  const isRootRelativeBase = normalizedBase.startsWith("/");
  const resolutionBase = isRootRelativeBase
    ? new URL(`${ensureTrailingSlash(normalizedBase)}`, ROOT_RELATIVE_ORIGIN)
    : new URL(ensureTrailingSlash(normalizedBase));
  const containedBasePath = trimTrailingSlashes(resolutionBase.pathname) || "/";
  const resolved = new URL(normalizedEndpoint, resolutionBase);

  if (resolved.origin !== resolutionBase.origin || !isPathContained(containedBasePath, resolved.pathname)) {
    throw new TypeError("API endpoint path must remain within the configured base URL.");
  }

  const resolvedPath = trimTrailingSlashes(resolved.pathname) || "/";
  if (resolvedPath === containedBasePath) {
    return normalizedBase;
  }

  return isRootRelativeBase ? resolved.pathname : resolved.toString();
}

function isPathContained(basePath: string, candidatePath: string): boolean {
  if (basePath === "/") {
    return candidatePath.startsWith("/");
  }

  return candidatePath === basePath || candidatePath.startsWith(`${basePath}/`);
}

function hasAmbiguousBackslash(value: string): boolean {
  return value.includes("\\") || ENCODED_BACKSLASH.test(value);
}

function ensureTrailingSlash(value: string): string {
  return value.endsWith("/") ? value : `${value}/`;
}

function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/u, "");
}

function collapseSlashes(value: string): string {
  return value.replace(/\/{2,}/gu, "/");
}
