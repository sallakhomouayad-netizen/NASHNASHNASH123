import type { ApiConfig } from "../../api/config/api-config";
import { createBackendApiConfig } from "../../api/config/backend-api-config";

/**
 * Server-side resolution of the backend base URL for the auth relay.
 *
 * `API_BASE_URL` is an optional server-only override, so the relay can reach the
 * backend over an internal address while the browser keeps using the public
 * value. When it is unset, the public variable remains the single source of
 * truth. Either way `createBackendApiConfig` enforces the exact `/api` prefix,
 * so an `/apis` typo fails here rather than becoming a confusing 404.
 */
export function resolveRelayBackendConfig(): ApiConfig {
  return createBackendApiConfig(
    process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL,
  );
}
