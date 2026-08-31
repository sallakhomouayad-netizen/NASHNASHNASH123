import {
  ApiRequestError,
  normalizeProtocolError,
} from "../../../lib/api/errors/api-error";
import { AUTH_RELAY_CLIENT_PATHS } from "../../../lib/auth/relay/relay-operations";
import type { HttpTransport } from "../../../lib/api/transport/http-transport";

export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}

export interface ChangePasswordRequest {
  readonly verificationToken: string;
  readonly newPassword: string;
}

export interface AuthTokenResponse {
  readonly accessToken: string;
  readonly tokenType: string;
  readonly accessTokenExpiresIn: number;
  readonly refreshTokenExpiresAt: string;
}

export interface AuthApi {
  login(request: LoginRequest, signal?: AbortSignal): Promise<AuthTokenResponse>;
  refresh(): Promise<AuthTokenResponse>;
  logout(): Promise<void>;
  logoutAll(accessToken: string): Promise<void>;
  changePassword(request: ChangePasswordRequest, accessToken: string): Promise<void>;
}

/**
 * Every operation here participates in the refresh-token cookie, so all of them
 * are addressed through the same-origin auth relay rather than the backend
 * directly. The transport passed in must therefore be based at the relay path.
 */
export function createAuthApi(transport: HttpTransport): AuthApi {
  return {
    async login(request, signal) {
      const response = await transport.request<unknown, LoginRequest>({
        path: AUTH_RELAY_CLIENT_PATHS.login,
        method: "POST",
        credentials: "same-origin",
        body: request,
        ...(signal === undefined ? {} : { signal }),
      });
      return parseAuthTokenResponse(response);
    },

    async refresh() {
      const response = await transport.request<unknown>({
        path: AUTH_RELAY_CLIENT_PATHS.refresh,
        method: "POST",
        credentials: "same-origin",
      });
      return parseAuthTokenResponse(response);
    },

    async logout() {
      await transport.request({
        path: AUTH_RELAY_CLIENT_PATHS.logout,
        method: "POST",
        credentials: "same-origin",
        responseType: "none",
      });
    },

    async logoutAll(accessToken) {
      await transport.request({
        path: AUTH_RELAY_CLIENT_PATHS["logout-all"],
        method: "POST",
        credentials: "same-origin",
        bearerToken: accessToken,
        responseType: "none",
      });
    },

    async changePassword(request, accessToken) {
      await transport.request<never, ChangePasswordRequest>({
        path: AUTH_RELAY_CLIENT_PATHS["password-change"],
        method: "POST",
        credentials: "same-origin",
        bearerToken: accessToken,
        body: request,
        responseType: "none",
      });
    },
  };
}

function parseAuthTokenResponse(value: unknown): AuthTokenResponse {
  if (!isRecord(value)) {
    throwProtocolError();
  }

  const accessToken = readNonEmptyString(value.accessToken);
  const tokenType = readNonEmptyString(value.tokenType);
  const accessTokenExpiresIn = value.accessTokenExpiresIn;
  const refreshTokenExpiresAt = readNonEmptyString(value.refreshTokenExpiresAt);

  if (
    !accessToken ||
    !tokenType ||
    typeof accessTokenExpiresIn !== "number" ||
    !Number.isFinite(accessTokenExpiresIn) ||
    accessTokenExpiresIn < 0 ||
    !refreshTokenExpiresAt
  ) {
    throwProtocolError();
  }

  return {
    accessToken,
    tokenType,
    accessTokenExpiresIn,
    refreshTokenExpiresAt,
  };
}

function throwProtocolError(): never {
  throw new ApiRequestError(normalizeProtocolError(200));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
