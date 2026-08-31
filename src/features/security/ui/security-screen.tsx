"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/shell/page-container";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuth, useAuthenticatedTransport } from "@/features/auth/ui/auth-provider";
import { createPasswordApi } from "../api/password-api";
import { PasswordChangeFlow } from "./password-change-flow";

export function SecurityScreen() {
  const router = useRouter();
  const transport = useAuthenticatedTransport();
  const { logout, logoutAll } = useAuth();
  const api = useMemo(() => createPasswordApi(transport), [transport]);

  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [logoutAllPending, setLogoutAllPending] = useState(false);
  const [logoutAllError, setLogoutAllError] = useState<string | null>(null);

  async function handleLogout() {
    if (logoutPending) {
      return;
    }
    setLogoutPending(true);
    const result = await logout();
    router.replace(
      result.serverRevocationSucceeded ? "/login" : "/login?logout=local-only",
    );
  }

  async function handleLogoutAll() {
    if (logoutAllPending) {
      return;
    }
    setLogoutAllPending(true);
    setLogoutAllError(null);

    const result = await logoutAll();

    if (result.serverRevocationSucceeded) {
      router.replace("/login?logout=all");
      return;
    }

    // The local session is cleared either way, so the user is signed out here;
    // what failed is server-side revocation of the *other* devices.
    setLogoutAllPending(false);
    setLogoutAllOpen(false);
    router.replace("/login?logout=all-failed");
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Account"
        title="Account & Security"
        description="Manage this session, revoke access on other devices, and change the administrator password."
      />

      <div className="nash-security-grid">
        <section className="nash-form-card" aria-labelledby="session-heading">
          <div className="nash-form-card__heading">
            <h2 id="session-heading">Sessions</h2>
            <p>
              Signing out ends this session only. Signing out everywhere revokes every
              active administrator session on every device.
            </p>
          </div>

          <div className="nash-security-panel">
            <div className="nash-security-panel__copy">
              <h3>Sign out</h3>
              <p>Ends the session in this browser.</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              disabled={logoutPending}
              aria-busy={logoutPending}
              onClick={() => void handleLogout()}
            >
              {logoutPending ? "Signing out..." : "Sign out"}
            </Button>
          </div>

          <div className="nash-security-panel nash-security-panel--danger">
            <div className="nash-security-panel__copy">
              <h3>Sign out of all devices</h3>
              <p>
                Revokes every administrator session everywhere, including this one.
                Anyone signed in elsewhere will need to sign in again.
              </p>
            </div>
            <Button
              type="button"
              variant="danger"
              disabled={logoutAllPending}
              onClick={() => {
                setLogoutAllError(null);
                setLogoutAllOpen(true);
              }}
            >
              Sign out everywhere
            </Button>
          </div>
        </section>

        <section className="nash-form-card" aria-labelledby="password-heading">
          <div className="nash-form-card__heading">
            <h2 id="password-heading">Password</h2>
          </div>
          <PasswordChangeFlow api={api} />
        </section>
      </div>

      <ConfirmDialog
        open={logoutAllOpen}
        title="Sign out of all devices?"
        description="Every administrator session will be revoked, including this one. You will need to sign in again."
        cancelLabel="Cancel"
        confirmLabel="Sign out everywhere"
        confirmVariant="danger"
        pending={logoutAllPending}
        {...(logoutAllError ? { errorMessage: logoutAllError } : {})}
        onOpenChange={(open) => {
          if (!open && !logoutAllPending) {
            setLogoutAllOpen(false);
            setLogoutAllError(null);
          }
        }}
        onConfirm={handleLogoutAll}
      />
    </PageContainer>
  );
}
