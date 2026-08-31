import type { ReactNode } from "react";
import { AdminShell } from "@/components/shell/admin-shell";
import { ToastProvider } from "@/components/ui/toast";
import { ProtectedAuthGate } from "@/features/auth/ui/protected-auth-gate";

export default function AdminLayout({ children }: { readonly children: ReactNode }) {
  return (
    <ProtectedAuthGate>
      {/* Above the routed page, so a toast raised just before a client-side
          navigation survives the transition and is still visible on the list. */}
      <ToastProvider>
        <AdminShell>{children}</AdminShell>
      </ToastProvider>
    </ProtectedAuthGate>
  );
}
