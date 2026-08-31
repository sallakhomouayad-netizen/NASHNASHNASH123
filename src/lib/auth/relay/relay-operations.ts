/**
 * The auth relay exists because the backend refresh cookie is issued with
 * `Secure; SameSite=Lax` from a plain-HTTP, cross-site origin, which browsers
 * refuse to store or send (see `docs/implementation/AUTH_SESSION_ARCHITECTURE.md`).
 *
 * It is deliberately an allowlist of five named operations rather than a
 * path-passthrough proxy: there is no way to reach an arbitrary backend path
 * through it, because no request value ever contributes to the target path.
 */
export type AuthRelayOperation =
  | "login"
  | "refresh"
  | "logout"
  | "logout-all"
  | "password-change";

/** What the relay does with its own refresh cookie once the backend replies. */
export type RefreshCookieOutcome = "store" | "clear";

export interface AuthRelayOperationSpec {
  /** Fixed backend path, relative to the configured `/api` base. */
  readonly backendPath: string;
  /** Whether a JSON request body is validated and forwarded. */
  readonly forwardsJsonBody: boolean;
  /** Whether the caller must supply a Bearer access token. */
  readonly requiresAuthorization: boolean;
  /** Whether the stored refresh token is replayed to the backend. */
  readonly sendsRefreshCookie: boolean;
  /** Whether a missing refresh token short-circuits to 401 without a backend call. */
  readonly refreshCookieRequired: boolean;
  /** Cookie handling after a successful backend response. */
  readonly successOutcome: RefreshCookieOutcome;
}

export const AUTH_RELAY_OPERATIONS: Readonly<
  Record<AuthRelayOperation, AuthRelayOperationSpec>
> = {
  login: {
    backendPath: "/admin/auth/login",
    forwardsJsonBody: true,
    requiresAuthorization: false,
    sendsRefreshCookie: false,
    refreshCookieRequired: false,
    successOutcome: "store",
  },
  refresh: {
    backendPath: "/admin/auth/refresh",
    forwardsJsonBody: false,
    requiresAuthorization: false,
    sendsRefreshCookie: true,
    refreshCookieRequired: true,
    successOutcome: "store",
  },
  logout: {
    backendPath: "/admin/auth/logout",
    forwardsJsonBody: false,
    requiresAuthorization: false,
    sendsRefreshCookie: true,
    refreshCookieRequired: false,
    successOutcome: "clear",
  },
  "logout-all": {
    backendPath: "/admin/auth/logout-all",
    forwardsJsonBody: false,
    requiresAuthorization: true,
    sendsRefreshCookie: true,
    refreshCookieRequired: false,
    successOutcome: "clear",
  },
  // The backend revokes every Admin session on a successful password change, so
  // the relay must drop its refresh token rather than keep a token that is dead.
  "password-change": {
    backendPath: "/admin/auth/password/change",
    forwardsJsonBody: true,
    requiresAuthorization: true,
    sendsRefreshCookie: true,
    refreshCookieRequired: false,
    successOutcome: "clear",
  },
};

/** Relative paths the browser-side auth client uses against the relay base. */
export const AUTH_RELAY_CLIENT_PATHS: Readonly<Record<AuthRelayOperation, string>> = {
  login: "/login",
  refresh: "/refresh",
  logout: "/logout",
  "logout-all": "/logout-all",
  "password-change": "/password/change",
};

/** Same-origin base the browser-side auth client posts to. */
export const AUTH_RELAY_BASE_PATH = "/api/auth";
