"use client";

import { useEffect, useRef, useState, type SubmitEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Brand } from "@/components/shell/brand";
import { Button } from "@/components/ui/button";
import { getLoginErrorMessage } from "@/features/auth/model/auth-errors";
import { resolveSafeReturnTo } from "@/lib/auth/redirect/safe-return-to";
import { useAuth } from "./auth-provider";

export function LoginScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { configurationError, login, status } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const loginAbortController = useRef<AbortController | undefined>(undefined);
  const errorRef = useRef<HTMLParagraphElement | null>(null);
  const returnTo = resolveSafeReturnTo(searchParams.get("returnTo"));

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(returnTo);
    }
  }, [returnTo, router, status]);

  useEffect(() => {
    return () => loginAbortController.current?.abort();
  }, []);

  useEffect(() => {
    if (errorMessage) {
      errorRef.current?.focus();
    }
  }, [errorMessage]);

  if (configurationError) {
    return (
      <AuthPageFrame>
        <p className="nash-auth-kicker">NASH management</p>
        <h1 className="nash-auth-title">Sign in unavailable</h1>
        <p className="nash-auth-description" role="alert">
          Authentication is not configured for this environment. Contact the administrator.
        </p>
      </AuthPageFrame>
    );
  }

  if (status === "bootstrapping") {
    return (
      <AuthPageFrame>
        <p className="nash-auth-status" role="status" aria-live="polite">
          Checking your session...
        </p>
      </AuthPageFrame>
    );
  }

  if (status === "authenticated") {
    return (
      <AuthPageFrame>
        <p className="nash-auth-status" role="status" aria-live="polite">
          Opening the Admin area...
        </p>
      </AuthPageFrame>
    );
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setErrorMessage(undefined);
    setIsSubmitting(true);
    const controller = new AbortController();
    loginAbortController.current = controller;

    try {
      await login({ email: email.trim(), password }, controller.signal);
      router.replace(returnTo);
    } catch (error) {
      setErrorMessage(getLoginErrorMessage(error));
    } finally {
      if (loginAbortController.current === controller) {
        loginAbortController.current = undefined;
      }
      setPassword("");
      setIsSubmitting(false);
    }
  }

  return (
    <AuthPageFrame>
      <div>
        <p className="nash-auth-kicker">NASH management</p>
        <h1 className="nash-auth-title">Sign in</h1>
        <p className="nash-auth-description">Use your administrator credentials.</p>
      </div>

      {searchParams.get("logout") === "local-only" ? (
        <p className="nash-auth-notice" role="status">
          You are signed out locally, but the server session could not be revoked.
        </p>
      ) : null}

      <form className="nash-auth-form" onSubmit={handleSubmit} aria-busy={isSubmitting}>
        <div className="nash-form-field">
          <label className="nash-form-label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            disabled={isSubmitting}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-describedby={errorMessage ? "login-error" : undefined}
            className="nash-input"
          />
        </div>

        <div className="nash-form-field">
          <label className="nash-form-label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            disabled={isSubmitting}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby={errorMessage ? "login-error" : undefined}
            className="nash-input"
          />
        </div>

        {errorMessage ? (
          <p
            ref={errorRef}
            id="login-error"
            className="nash-auth-alert"
            role="alert"
            tabIndex={-1}
          >
            {errorMessage}
          </p>
        ) : null}

        <Button type="submit" disabled={isSubmitting} fullWidth>
          {isSubmitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </AuthPageFrame>
  );
}

function AuthPageFrame({ children }: { readonly children: ReactNode }) {
  return (
    <main className="nash-auth-page">
      <section className="nash-auth-card" aria-label="NASH Admin authentication">
        <div className="nash-auth-card__brand">
          <Brand />
        </div>
        {children}
      </section>
    </main>
  );
}
