import { Suspense } from "react";
import { LoginScreen } from "@/features/auth/ui/login-screen";

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginScreen />
    </Suspense>
  );
}

function LoginFallback() {
  return (
    <main className="nash-auth-state-screen">
      <section className="nash-auth-state-card" aria-label="Sign in status">
        <p role="status" aria-live="polite">
          Loading sign in...
        </p>
      </section>
    </main>
  );
}
