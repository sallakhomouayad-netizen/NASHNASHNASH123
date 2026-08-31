import { createAuthApi } from "@/features/auth/api/auth-api";
import { createApiConfig } from "@/lib/api/config/api-config";
import { createBackendApiConfig } from "@/lib/api/config/backend-api-config";
import { createHttpTransport } from "@/lib/api/transport/http-transport";
import { AUTH_RELAY_BASE_PATH } from "@/lib/auth/relay/relay-operations";
import { createAuthenticatedHttpTransport } from "@/lib/auth/session/authenticated-transport";
import { createAuthSessionController } from "@/lib/auth/session/session-controller";

/**
 * Two transports, deliberately:
 *
 * - `relayTransport` targets the same-origin auth relay, because refresh-token
 *   cookie participation is impossible cross-site in this topology.
 * - `backendTransport` targets the backend `/api` base directly with Bearer
 *   tokens. Feature APIs need no cookie, and the backend already sends the CORS
 *   headers for it, so proxying them would add a hop for nothing — and §17 of
 *   the directive forbids proxying all APIs.
 */
export function createBrowserAuthRuntime() {
  const backendConfig = createBackendApiConfig(process.env.NEXT_PUBLIC_API_BASE_URL);
  const backendTransport = createHttpTransport(backendConfig);

  const relayTransport = createHttpTransport(createApiConfig(AUTH_RELAY_BASE_PATH));

  const authApi = createAuthApi(relayTransport);
  const session = createAuthSessionController(authApi);
  const authenticatedTransport = createAuthenticatedHttpTransport(
    backendTransport,
    session,
  );

  return {
    session,
    authenticatedTransport,
    /** Unauthenticated backend transport, used only for `GET /health`. */
    publicTransport: backendTransport,
  };
}

export type BrowserAuthRuntime = ReturnType<typeof createBrowserAuthRuntime>;
