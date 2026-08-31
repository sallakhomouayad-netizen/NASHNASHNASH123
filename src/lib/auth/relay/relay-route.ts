import type { NextRequest } from "next/server";
import { RELAY_REFRESH_COOKIE_NAME } from "./relay-cookie";
import { resolveRelayBackendConfig } from "./relay-config";
import {
  forwardAuthRelayRequest,
  relayConfigurationErrorResponse,
} from "./relay-forward";
import type { AuthRelayOperation } from "./relay-operations";

/**
 * Adapts a `NextRequest` down to the narrow shape the relay forwarder accepts.
 *
 * Each auth route file is a one-line call to this, which keeps the allowlist in
 * the filesystem: there is no dynamic segment, so no request value can ever
 * contribute to the outbound backend path.
 */
export function handleAuthRelayRoute(
  operation: AuthRelayOperation,
  request: NextRequest,
): Promise<Response> {
  const secure = isSecureRequest(request);

  let config;
  try {
    config = resolveRelayBackendConfig();
  } catch {
    return Promise.resolve(relayConfigurationErrorResponse(secure));
  }

  return forwardAuthRelayRequest(
    operation,
    {
      secure,
      authorization: request.headers.get("authorization") ?? undefined,
      refreshCookie: request.cookies.get(RELAY_REFRESH_COOKIE_NAME)?.value,
      readBody: () => request.text(),
    },
    { config },
  );
}

function isSecureRequest(request: NextRequest): boolean {
  if (request.nextUrl.protocol === "https:") {
    return true;
  }

  // Behind a TLS-terminating proxy the connection to Next is plain HTTP, so the
  // forwarded scheme decides whether a `Secure` cookie can be stored at all.
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (!forwardedProto) {
    return false;
  }

  return forwardedProto.split(",", 1)[0]?.trim().toLowerCase() === "https";
}
