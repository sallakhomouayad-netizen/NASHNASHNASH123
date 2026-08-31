"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";

export function ProtectedAuthGate({ children }: { readonly children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { configurationError, status } = useAuth();

  useEffect(() => {
    if (status === "unauthenticated" && !configurationError) {
      const returnTo = pathname || "/admin";
      router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    }
  }, [configurationError, pathname, router, status]);

  if (configurationError) {
    return (
      <main className="nash-auth-state-screen">
        <section className="nash-auth-state-card" aria-label="Authentication configuration error">
          <p role="alert">
            Authentication is not configured for this environment. Contact the administrator.
          </p>
        </section>
      </main>
    );
  }

  if (status === "bootstrapping") {
    return (
      <main className="nash-auth-state-screen">
        <section className="nash-auth-state-card" aria-label="Session status">
          <p role="status" aria-live="polite">
            Checking your session...
          </p>
        </section>
      </main>
    );
  }

  if (status === "unauthenticated") {
    return (
      <main className="nash-auth-state-screen">
        <section className="nash-auth-state-card" aria-label="Session status">
          <p role="status" aria-live="polite">
            Redirecting to sign in...
          </p>
        </section>
      </main>
    );
  }

  return children;
}
