import { ApiRequestError } from "../../../lib/api/errors/api-error";
import { safeRequestMessage } from "../../../lib/api/errors/error-copy";

/** Contract: `ChangePasswordDto.newPassword` has minLength 12, maxLength 128. */
export const NEW_PASSWORD_MIN_LENGTH = 12;
export const NEW_PASSWORD_MAX_LENGTH = 128;

/** Contract: `VerifyPasswordChangeDto.code`, example `"123456"`. */
export const OTP_MAX_LENGTH = 12;

export function validateNewPassword(
  password: string,
  confirmation: string,
): string | undefined {
  if (password.length < NEW_PASSWORD_MIN_LENGTH) {
    return `The new password must be at least ${NEW_PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > NEW_PASSWORD_MAX_LENGTH) {
    return `The new password must be ${NEW_PASSWORD_MAX_LENGTH} characters or fewer.`;
  }
  if (password !== confirmation) {
    return "The two passwords do not match.";
  }
  return undefined;
}

export function validateOtpCode(code: string): string | undefined {
  const trimmed = code.trim();
  if (trimmed.length === 0) {
    return "Enter the verification code from your email.";
  }
  if (trimmed.length > OTP_MAX_LENGTH) {
    return "That verification code is not valid.";
  }
  return undefined;
}

export function mapPasswordRequestError(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "The verification email could not be requested. Please try again.";
  }
  if (error.details.code === "RATE_LIMIT_EXCEEDED" || error.details.status === 429) {
    return "Too many verification requests. Wait a few minutes before trying again.";
  }
  return safeRequestMessage(error);
}

export function mapOtpVerificationError(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "The verification code could not be checked. Please try again.";
  }

  const { code, status } = error.details;

  if (code === "PASSWORD_OTP_INVALID_OR_EXPIRED") {
    return "That verification code is incorrect or has expired. Request a new code and try again.";
  }
  if (code === "RATE_LIMIT_EXCEEDED" || status === 429) {
    return "Too many attempts. Wait a few minutes before trying again.";
  }
  // A 401 here can mean either a bad code or an expired access token, so it is
  // never reported as a definite "wrong code".
  if (status === 401) {
    return "The code could not be verified. It may be incorrect or expired, or your session may have ended. Request a new code, or sign in again.";
  }
  if (status === 400) {
    return "That verification code is not valid.";
  }

  return safeRequestMessage(error);
}

export function mapPasswordChangeError(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "The password could not be changed. Please try again.";
  }

  const { code, fieldErrors, status } = error.details;

  if (
    code === "PASSWORD_CHANGE_TOKEN_INVALID_OR_EXPIRED" ||
    code === "PASSWORD_CHANGE_TOKEN_INVALID" ||
    code === "PASSWORD_VERIFICATION_EXPIRED_OR_USED"
  ) {
    return "This verification has expired or was already used. Start the password change again.";
  }

  const passwordFieldError = fieldErrors.find(
    (fieldError) => fieldError.field === "newPassword",
  );
  if (passwordFieldError) {
    return passwordFieldError.code === "MIN_LENGTH"
      ? `The new password must be at least ${NEW_PASSWORD_MIN_LENGTH} characters.`
      : `The new password was rejected. Choose a different password.`;
  }

  if (status === 400) {
    return "The password change request was rejected. Start the password change again.";
  }

  return safeRequestMessage(error);
}
