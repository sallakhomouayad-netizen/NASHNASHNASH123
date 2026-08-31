import {
  API_BASE_URL_ERROR,
  createApiConfig,
  type ApiConfig,
} from "./api-config";

/**
 * The current E-Menu OpenAPI contract is rooted at exactly `/api`.
 * Keeping this validation separate from the generic URL joiner lets lower-level
 * helpers remain reusable while preventing environment typos such as `/apis`
 * from reaching the backend as misleading 404 requests.
 */
export const E_MENU_API_BASE_PATH = "/api";

export function createBackendApiConfig(baseUrl: string | undefined | null): ApiConfig {
  const config = createApiConfig(baseUrl);

  if (readPathname(config.baseUrl) !== E_MENU_API_BASE_PATH) {
    throw new Error(API_BASE_URL_ERROR);
  }

  return config;
}

function readPathname(baseUrl: string): string {
  if (baseUrl.startsWith("/")) {
    return normalizePathname(baseUrl);
  }

  return normalizePathname(new URL(baseUrl).pathname);
}

function normalizePathname(pathname: string): string {
  const normalized = pathname.replace(/\/{2,}/gu, "/").replace(/\/+$/u, "");
  return normalized || "/";
}
