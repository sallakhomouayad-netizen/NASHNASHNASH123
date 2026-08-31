import { ApiRequestError } from "../../../lib/api/errors/api-error";

const INVALID_CREDENTIALS = "Invalid email or password.";
const RATE_LIMITED = "Too many sign-in attempts. Please try again later.";
const INVALID_REQUEST = "Check your email and password and try again.";
const TEMPORARILY_UNAVAILABLE = "The authentication service is temporarily unavailable. Please try again.";
const GENERIC_SIGN_IN_ERROR = "Sign in could not be completed. Please try again.";

export function getLoginErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return GENERIC_SIGN_IN_ERROR;
  }

  const { code, kind, status } = error.details;

  if (code === "AUTH_INVALID_CREDENTIALS" || status === 401) {
    return INVALID_CREDENTIALS;
  }

  if (code === "RATE_LIMIT_EXCEEDED" || status === 429) {
    return RATE_LIMITED;
  }

  if (status === 400) {
    return INVALID_REQUEST;
  }

  if (kind === "network" || kind === "protocol" || status >= 500) {
    return TEMPORARILY_UNAVAILABLE;
  }

  return GENERIC_SIGN_IN_ERROR;
}
