export const PUBLIC_MENU_API_CONFIGURATION_ERROR =
  "Public Menu API configuration is unavailable.";

export interface PublicMenuApiEnvironment {
  readonly API_BASE_URL?: string | undefined;
  readonly NEXT_PUBLIC_API_BASE_URL?: string | undefined;
}

/**
 * Resolves the server Public Menu API base without inventing an environment.
 * The private server value wins; the documented public value is only a fallback.
 */
export function resolvePublicMenuApiBaseUrl(
  environment: PublicMenuApiEnvironment,
): string {
  const serverBaseUrl = normalizeConfiguredValue(environment.API_BASE_URL);
  if (serverBaseUrl !== undefined) {
    return serverBaseUrl;
  }

  const publicFallback = normalizeConfiguredValue(
    environment.NEXT_PUBLIC_API_BASE_URL,
  );
  if (publicFallback !== undefined) {
    return publicFallback;
  }

  throw new Error(PUBLIC_MENU_API_CONFIGURATION_ERROR);
}

function normalizeConfiguredValue(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  const normalized = value.trim();
  return normalized.length === 0 ? undefined : normalized;
}
