import type { ApiRequestError } from "./api-error";

/**
 * Display copy shared by every feature's error mapper.
 *
 * Raw backend payloads are never shown. Behaviour is decided from the stable
 * `code`, `errors[]` and HTTP status; these strings are the human-facing layer
 * on top of that decision.
 */
export function safeRequestMessage(error: ApiRequestError): string {
  const { kind, status } = error.details;

  if (kind === "network") {
    return "The API could not be reached. Check your connection and try again.";
  }
  if (status === 429) {
    return "Too many requests. Please wait a moment and try again.";
  }
  if (status === 401) {
    return "Your session is no longer valid. Sign in again to continue.";
  }
  if (status >= 500 || kind === "protocol") {
    return "The service is temporarily unavailable. Please try again.";
  }

  return "The request could not be completed. Please try again.";
}

/** Maps an `ApiValidationErrorCode` onto field-level copy. */
export function validationFieldMessage(label: string, code: string | undefined): string {
  switch (code) {
    case "REQUIRED":
      return `${label} is required.`;
    case "MIN_LENGTH":
      return `${label} is too short.`;
    case "MAX_LENGTH":
      return `${label} is too long.`;
    case "MIN_VALUE":
      return `${label} is below the allowed minimum.`;
    case "MAX_VALUE":
      return `${label} is above the allowed maximum.`;
    case "INVALID_EMAIL":
      return `Enter a valid email address.`;
    case "INVALID_INTEGER":
    case "INVALID_BOOLEAN":
    case "INVALID_STRING":
    case "INVALID_FORMAT":
    case "INVALID_VALUE":
      return `Enter a valid ${label.toLowerCase()}.`;
    case "UNKNOWN_PROPERTY":
      return `${label} is not accepted by the server.`;
    default:
      return `Check the ${label.toLowerCase()} value.`;
  }
}
