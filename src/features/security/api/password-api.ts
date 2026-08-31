import {
  ApiRequestError,
  normalizeProtocolError,
} from "../../../lib/api/errors/api-error";
import type { AuthenticatedHttpTransport } from "../../../lib/auth/session/authenticated-transport";

export interface PasswordChangeVerification {
  /**
   * Short-lived token returned by OTP verification. It is held in memory for the
   * duration of the flow only, and is never rendered, logged or persisted.
   */
  readonly verificationToken: string;
  readonly expiresIn: number;
}

export interface PasswordApi {
  /** `202 Accepted` — the backend queues a verification email. */
  requestPasswordChange(signal?: AbortSignal): Promise<void>;
  verifyPasswordChange(
    code: string,
    signal?: AbortSignal,
  ): Promise<PasswordChangeVerification>;
}

/**
 * These two steps are Bearer-only and do not touch the refresh cookie, so they
 * go directly to the backend. The third step — the change itself — clears the
 * cookie, so it runs through the auth relay and lives on the session controller.
 */
export function createPasswordApi(transport: AuthenticatedHttpTransport): PasswordApi {
  return {
    async requestPasswordChange(signal) {
      await transport.request<never>({
        path: "admin/auth/password/change-request",
        method: "POST",
        responseType: "none",
        signal,
      });
    },

    async verifyPasswordChange(code, signal) {
      const payload = await transport.request<unknown, { code: string }>({
        path: "admin/auth/password/verify",
        method: "POST",
        body: { code },
        signal,
      });
      return parseVerificationResponse(payload);
    },
  };
}

function parseVerificationResponse(value: unknown): PasswordChangeVerification {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ApiRequestError(normalizeProtocolError(200));
  }

  const record = value as Record<string, unknown>;
  const verificationToken =
    typeof record.verificationToken === "string" ? record.verificationToken.trim() : "";
  const expiresIn = record.expiresIn;

  if (
    verificationToken.length === 0 ||
    typeof expiresIn !== "number" ||
    !Number.isFinite(expiresIn) ||
    expiresIn < 0
  ) {
    throw new ApiRequestError(normalizeProtocolError(200));
  }

  return { verificationToken, expiresIn };
}
