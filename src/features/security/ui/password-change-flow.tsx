"use client";

import { useRef, useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form-primitives";
import { useAuth } from "@/features/auth/ui/auth-provider";
import type { PasswordApi } from "../api/password-api";
import {
  mapOtpVerificationError,
  mapPasswordChangeError,
  mapPasswordRequestError,
  NEW_PASSWORD_MAX_LENGTH,
  NEW_PASSWORD_MIN_LENGTH,
  OTP_MAX_LENGTH,
  validateNewPassword,
  validateOtpCode,
} from "../model/password-rules";

type FlowStep = "idle" | "code" | "password" | "done";

interface PasswordChangeFlowProps {
  readonly api: PasswordApi;
}

/**
 * The backend's documented three-step flow:
 *
 *   1. `POST /admin/auth/password/change-request` → `202`, emails an OTP
 *   2. `POST /admin/auth/password/verify` → `200 { verificationToken }`
 *   3. `POST /admin/auth/password/change` → `204`, and revokes **all** sessions
 *
 * The OTP and the verification token are held in component state for the length
 * of the flow only. Neither is rendered back, written to storage, put in a URL,
 * or logged.
 */
export function PasswordChangeFlow({ api }: PasswordChangeFlowProps) {
  const router = useRouter();
  const { changePassword } = useAuth();

  const [step, setStep] = useState<FlowStep>("idle");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Never rendered; never leaves this component except as a request body.
  const verificationTokenRef = useRef<string | null>(null);

  function resetSecrets() {
    verificationTokenRef.current = null;
    setCode("");
    setNewPassword("");
    setConfirmPassword("");
  }

  async function requestCode() {
    if (pending) {
      return;
    }

    setPending(true);
    setError(null);
    setNotice(null);

    try {
      await api.requestPasswordChange();
      setStep("code");
      setNotice(
        "A verification code has been sent to the administrator email address on file.",
      );
    } catch (caught) {
      setError(mapPasswordRequestError(caught));
    } finally {
      setPending(false);
    }
  }

  async function submitCode(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const validationError = validateOtpCode(code);
    if (validationError) {
      setError(validationError);
      return;
    }

    setPending(true);
    setError(null);
    setNotice(null);

    try {
      const verification = await api.verifyPasswordChange(code.trim());
      verificationTokenRef.current = verification.verificationToken;
      setCode("");
      setStep("password");
      setNotice("Code verified. Choose a new password.");
    } catch (caught) {
      setError(mapOtpVerificationError(caught));
    } finally {
      setPending(false);
    }
  }

  async function submitPassword(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const validationError = validateNewPassword(newPassword, confirmPassword);
    if (validationError) {
      setError(validationError);
      return;
    }

    const verificationToken = verificationTokenRef.current;
    if (!verificationToken) {
      setError("This verification has expired. Start the password change again.");
      setStep("idle");
      return;
    }

    setPending(true);
    setError(null);
    setNotice(null);

    try {
      await changePassword({ verificationToken, newPassword });
      // The backend revokes every session on success, so this is a full sign-out.
      resetSecrets();
      setStep("done");
      router.replace("/login?passwordChanged=1");
    } catch (caught) {
      setError(mapPasswordChangeError(caught));
      setPending(false);
    }
  }

  function cancelFlow() {
    resetSecrets();
    setStep("idle");
    setError(null);
    setNotice(null);
  }

  return (
    <div className="nash-security-panel">
      <div className="nash-security-panel__copy">
        <h3>Change password</h3>
        <p>
          A verification code is emailed to the administrator address on file. Changing
          the password signs out every device, including this one.
        </p>
      </div>

      {notice ? (
        <p className="nash-inline-alert nash-inline-alert--success" role="status">
          {notice}
        </p>
      ) : null}

      {error ? (
        <p className="nash-inline-alert nash-inline-alert--danger" role="alert">
          {error}
        </p>
      ) : null}

      {step === "idle" ? (
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          aria-busy={pending}
          onClick={() => void requestCode()}
        >
          {pending ? "Sending code..." : "Send verification code"}
        </Button>
      ) : null}

      {step === "code" ? (
        <form className="nash-security-form" onSubmit={submitCode} aria-busy={pending}>
          <Field id="password-otp" label="Verification code" required>
            {(fieldProps) => (
              <input
                {...fieldProps}
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={OTP_MAX_LENGTH}
                value={code}
                required
                onChange={(event) => setCode(event.target.value)}
              />
            )}
          </Field>
          <div className="nash-security-form__actions">
            <Button type="button" variant="ghost" disabled={pending} onClick={cancelFlow}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => void requestCode()}
            >
              Resend code
            </Button>
            <Button type="submit" disabled={pending} aria-busy={pending}>
              {pending ? "Verifying..." : "Verify code"}
            </Button>
          </div>
        </form>
      ) : null}

      {step === "password" ? (
        <form
          className="nash-security-form"
          onSubmit={submitPassword}
          aria-busy={pending}
        >
          <Field
            id="new-password"
            label="New password"
            required
            help={`Between ${NEW_PASSWORD_MIN_LENGTH} and ${NEW_PASSWORD_MAX_LENGTH} characters.`}
          >
            {(fieldProps) => (
              <input
                {...fieldProps}
                name="newPassword"
                type="password"
                autoComplete="new-password"
                maxLength={NEW_PASSWORD_MAX_LENGTH}
                value={newPassword}
                required
                onChange={(event) => setNewPassword(event.target.value)}
              />
            )}
          </Field>

          <Field id="confirm-password" label="Confirm new password" required>
            {(fieldProps) => (
              <input
                {...fieldProps}
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                maxLength={NEW_PASSWORD_MAX_LENGTH}
                value={confirmPassword}
                required
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            )}
          </Field>

          <div className="nash-security-form__actions">
            <Button type="button" variant="ghost" disabled={pending} onClick={cancelFlow}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending} aria-busy={pending}>
              {pending ? "Changing password..." : "Change password"}
            </Button>
          </div>
        </form>
      ) : null}

      {step === "done" ? (
        <p className="nash-inline-alert nash-inline-alert--success" role="status">
          Password changed. Signing you out...
        </p>
      ) : null}
    </div>
  );
}
