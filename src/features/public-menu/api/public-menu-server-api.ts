import { createBackendApiConfig } from "../../../lib/api/config/backend-api-config";
import {
  createHttpTransport,
  type FetchLike,
} from "../../../lib/api/transport/http-transport";
import { createPublicMenuApi, type PublicMenuApi } from "./public-menu-api";

export const PUBLIC_MENU_SERVER_API_BASE_URL_ERROR =
  "Public Menu server API base URL must be an absolute HTTP(S) URL rooted at /api.";

export interface PublicMenuServerApiOptions {
  /** Pass API_BASE_URL first, then NEXT_PUBLIC_API_BASE_URL as an explicit fallback. */
  readonly baseUrl: string | undefined | null;
  readonly fetchImpl?: FetchLike;
}

/**
 * The backend has been observed accepting a TCP connection and then returning
 * zero HTTP bytes. `fetch` applies no timeout of its own, so a server render
 * would await that forever and the Public route would hang instead of reaching
 * its branded recovery surface. These are two small catalogue GETs, so this
 * ceiling sits far above a healthy response and well inside a reader's patience.
 */
export const PUBLIC_MENU_SERVER_TIMEOUT_MS = 10_000;

/**
 * Server-oriented construction boundary for the production Public route.
 *
 * The caller owns environment lookup so no private base URL is captured in a
 * client module. All requests use correctness-first `no-store` semantics and a
 * bounded failure deadline.
 */
export function createPublicMenuServerApi(
  options: PublicMenuServerApiOptions,
): PublicMenuApi {
  assertServerRuntime();
  const config = createBackendApiConfig(options.baseUrl);
  if (config.baseUrl.startsWith("/")) {
    throw new Error(PUBLIC_MENU_SERVER_API_BASE_URL_ERROR);
  }

  const transport = createHttpTransport(
    config,
    createNoStoreFetch(options.fetchImpl ?? fetch),
  );

  return createPublicMenuApi(transport);
}

export function createNoStoreFetch(
  fetchImpl: FetchLike,
  timeoutMs: number = PUBLIC_MENU_SERVER_TIMEOUT_MS,
): FetchLike {
  return (input, init) => {
    const deadline = AbortSignal.timeout(timeoutMs);
    // A caller-supplied signal still wins; the deadline only adds an upper bound.
    const signal = init?.signal ? AbortSignal.any([init.signal, deadline]) : deadline;

    return fetchImpl(input, {
      ...init,
      cache: "no-store",
      signal,
    });
  };
}

function assertServerRuntime(): void {
  if (typeof window !== "undefined") {
    throw new Error("The Public Menu server API must not run in the browser.");
  }
}
