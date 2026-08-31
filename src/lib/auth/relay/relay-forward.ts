import { joinApiUrl, type ApiConfig } from "../../api/config/api-config";
import {
  BACKEND_REFRESH_COOKIE_NAME,
  readBackendRefreshCookie,
  serializeClearedRelayRefreshCookie,
  serializeRelayRefreshCookie,
} from "./relay-cookie";
import { coalesceRefresh, type CoalescedRefresh } from "./refresh-coalescer";
import {
  AUTH_RELAY_OPERATIONS,
  type AuthRelayOperation,
} from "./relay-operations";

export type RelayFetch = (
  input: string,
  init: RequestInit,
) => Promise<Response>;

/**
 * The subset of an incoming request the relay is allowed to look at. Keeping it
 * this narrow is the point: nothing else from the browser can influence the
 * outbound request, so there is no header, path or cookie passthrough.
 */
export interface AuthRelayRequest {
  /** Whether the browser reached us over HTTPS, which drives cookie `Secure`. */
  readonly secure: boolean;
  /** Raw `Authorization` header, when the caller sent one. */
  readonly authorization?: string | undefined;
  /** Value of the relay's own refresh cookie, when present. */
  readonly refreshCookie?: string | undefined;
  /** Reads the request body as text. Only called for JSON-body operations. */
  readBody(): Promise<string>;
}

export interface AuthRelayDependencies {
  /**
   * Resolved by the caller. Keeping environment reading out of this module
   * leaves the forwarder pure and directly testable.
   */
  readonly config: ApiConfig;
  readonly fetchImpl?: RelayFetch;
}

/** Requests to the auth endpoints are tiny; anything larger is not a real login. */
const MAX_JSON_BODY_BYTES = 4096;

export async function forwardAuthRelayRequest(
  operation: AuthRelayOperation,
  request: AuthRelayRequest,
  dependencies: AuthRelayDependencies,
): Promise<Response> {
  const spec = AUTH_RELAY_OPERATIONS[operation];
  const cookieOptions = { secure: request.secure };
  const config = dependencies.config;

  const authorization = spec.requiresAuthorization
    ? normalizeBearerAuthorization(request.authorization)
    : undefined;

  if (spec.requiresAuthorization && authorization === undefined) {
    return errorResponse(401, "Authentication is required.", cookieOptions, {
      clearCookie: false,
      code: "AUTHENTICATION_REQUIRED",
    });
  }

  const refreshToken = spec.sendsRefreshCookie ? request.refreshCookie : undefined;

  if (spec.refreshCookieRequired && !refreshToken) {
    // No stored session: answer exactly as the backend would, without a round trip.
    return errorResponse(
      401,
      "Invalid or expired refresh token.",
      cookieOptions,
      { clearCookie: true, code: "REFRESH_TOKEN_INVALID_OR_EXPIRED" },
    );
  }

  let body: string | undefined;
  if (spec.forwardsJsonBody) {
    const parsed = await readJsonObjectBody(request);
    if (!parsed.ok) {
      return errorResponse(400, parsed.message, cookieOptions, {
        clearCookie: false,
        code: "VALIDATION_FAILED",
      });
    }
    body = parsed.body;
  }

  const headers = new Headers({ Accept: "application/json" });
  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (authorization !== undefined) {
    headers.set("Authorization", authorization);
  }
  if (refreshToken) {
    headers.set("Cookie", `${BACKEND_REFRESH_COOKIE_NAME}=${refreshToken}`);
  }

  const fetchImpl = dependencies.fetchImpl ?? defaultRelayFetch;
  const url = joinApiUrl(config.baseUrl, spec.backendPath);

  const callBackend = async (): Promise<CoalescedRefresh> => {
    const backendResponse = await fetchImpl(url, {
      method: "POST",
      headers,
      // Never follow a redirect: the backend contract has none here, and a
      // redirect could otherwise carry the Authorization header elsewhere.
      redirect: "manual",
      ...(body === undefined ? {} : { body }),
    });
    return materialize(backendResponse);
  };

  let outcome: CoalescedRefresh;
  try {
    // Refresh rotates the token, so two callers presenting the same one cannot
    // both succeed upstream. Share a single rotation between them instead.
    outcome =
      operation === "refresh" && refreshToken
        ? await coalesceRefresh(refreshToken, callBackend)
        : await callBackend();
  } catch {
    return errorResponse(
      502,
      "The authentication service could not be reached.",
      cookieOptions,
      { clearCookie: false },
    );
  }

  return buildRelayResponse(operation, outcome, cookieOptions);
}

/**
 * Reads the upstream response into plain values. A `Response` body can only be
 * consumed once, so a shared result must be materialized before it is handed to
 * more than one caller.
 */
async function materialize(response: Response): Promise<CoalescedRefresh> {
  const setCookieHeaders = readSetCookieHeaders(response);
  const refreshCookie = setCookieHeaders.find((header) =>
    header.startsWith(`${BACKEND_REFRESH_COOKIE_NAME}=`),
  );

  if (response.status === 204) {
    return { status: 204, body: null, setCookie: refreshCookie, isJson: false };
  }

  const mediaType = (response.headers.get("content-type") ?? "")
    .split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  const isJson = mediaType === "application/json" || (mediaType ?? "").endsWith("+json");

  return {
    status: response.status,
    body: isJson ? await response.text() : null,
    setCookie: refreshCookie,
    isJson,
  };
}

function buildRelayResponse(
  operation: AuthRelayOperation,
  outcome: CoalescedRefresh,
  cookieOptions: { readonly secure: boolean },
): Response {
  const spec = AUTH_RELAY_OPERATIONS[operation];
  const headers = new Headers();
  const succeeded = outcome.status >= 200 && outcome.status < 300;

  if (!succeeded || spec.successOutcome === "clear") {
    // Any auth failure, and every deliberate termination, drops the stored token.
    headers.append("Set-Cookie", serializeClearedRelayRefreshCookie(cookieOptions));
  } else {
    const rotated = outcome.setCookie
      ? readBackendRefreshCookie([outcome.setCookie])
      : undefined;
    if (rotated) {
      headers.append("Set-Cookie", serializeRelayRefreshCookie(rotated, cookieOptions));
    }
    // If the backend did not rotate, the existing cookie stays valid untouched.
  }

  // Auth responses must never be cached by a browser or an intermediary.
  headers.set("Cache-Control", "no-store");

  if (outcome.status === 204) {
    return new Response(null, { status: 204, headers });
  }

  if (!outcome.isJson || outcome.body === null || !isParseableJson(outcome.body)) {
    return new Response(
      JSON.stringify({
        statusCode: 502,
        message: "The authentication service returned an unexpected response.",
      }),
      { status: 502, headers: withJson(headers) },
    );
  }

  return new Response(outcome.body, {
    status: outcome.status,
    headers: withJson(headers),
  });
}

function isParseableJson(body: string): boolean {
  try {
    JSON.parse(body);
    return true;
  } catch {
    return false;
  }
}

function readSetCookieHeaders(response: Response): readonly string[] {
  const headers = response.headers as Headers & {
    getSetCookie?: () => string[];
  };

  if (typeof headers.getSetCookie === "function") {
    return headers.getSetCookie();
  }

  const single = headers.get("set-cookie");
  return single === null ? [] : [single];
}

interface JsonBodyResult {
  readonly ok: boolean;
  readonly body: string;
  readonly message: string;
}

async function readJsonObjectBody(request: AuthRelayRequest): Promise<JsonBodyResult> {
  let raw: string;
  try {
    raw = await request.readBody();
  } catch {
    return { ok: false, body: "", message: "The request body could not be read." };
  }

  if (raw.length > MAX_JSON_BODY_BYTES) {
    return { ok: false, body: "", message: "The request body is too large." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, body: "", message: "The request body must be valid JSON." };
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { ok: false, body: "", message: "The request body must be a JSON object." };
  }

  // Re-serializing from the parsed object drops anything the browser appended
  // beyond well-formed JSON before it reaches the backend.
  return { ok: true, body: JSON.stringify(parsed), message: "" };
}

function normalizeBearerAuthorization(value: string | undefined): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const match = /^Bearer[ ]([\x21-\x7E]+)$/u.exec(value.trim());
  return match ? `Bearer ${match[1]}` : undefined;
}

interface ErrorResponseOptions {
  readonly clearCookie: boolean;
  readonly code?: string;
}

function errorResponse(
  status: number,
  message: string,
  cookieOptions: { readonly secure: boolean },
  options: ErrorResponseOptions,
): Response {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (options.clearCookie) {
    headers.append("Set-Cookie", serializeClearedRelayRefreshCookie(cookieOptions));
  }

  return new Response(
    JSON.stringify({
      statusCode: status,
      ...(options.code ? { code: options.code } : {}),
      message,
    }),
    { status, headers: withJson(headers) },
  );
}

function withJson(headers: Headers): Headers {
  headers.set("Content-Type", "application/json; charset=utf-8");
  return headers;
}

const defaultRelayFetch: RelayFetch = (input, init) => fetch(input, init);

/** Used by the route adapter when backend configuration is missing or invalid. */
export function relayConfigurationErrorResponse(secure: boolean): Response {
  return errorResponse(
    500,
    "The authentication service is not configured.",
    { secure },
    { clearCookie: false },
  );
}
