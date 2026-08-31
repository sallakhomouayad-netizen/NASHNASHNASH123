"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type {
  ChangePasswordRequest,
  LoginRequest,
} from "@/features/auth/api/auth-api";
import {
  createBrowserAuthRuntime,
  type BrowserAuthRuntime,
} from "@/features/auth/runtime/browser-auth-runtime";
import type { AuthenticatedHttpTransport } from "@/lib/auth/session/authenticated-transport";
import type { HttpTransport } from "@/lib/api/transport/http-transport";
import type {
  AuthStatus,
  LogoutResult,
} from "@/lib/auth/session/session-controller";

interface AuthContextValue {
  readonly status: AuthStatus;
  readonly configurationError: boolean;
  readonly authenticatedTransport?: AuthenticatedHttpTransport;
  readonly publicTransport?: HttpTransport;
  login(request: LoginRequest, signal?: AbortSignal): Promise<void>;
  logout(): Promise<LogoutResult>;
  logoutAll(): Promise<LogoutResult>;
  changePassword(request: ChangePasswordRequest): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
  readonly children: ReactNode;
}

type RuntimeResult =
  | { readonly ok: true; readonly runtime: BrowserAuthRuntime }
  | { readonly ok: false };

export function AuthProvider({ children }: AuthProviderProps) {
  const [runtimeResult] = useState<RuntimeResult>(() => {
    try {
      return { ok: true, runtime: createBrowserAuthRuntime() };
    } catch {
      return { ok: false };
    }
  });

  if (!runtimeResult.ok) {
    return (
      <AuthContext.Provider
        value={{
          status: "unauthenticated",
          configurationError: true,
          login: rejectUnavailable,
          logout: async () => ({ serverRevocationSucceeded: false }),
          logoutAll: async () => ({ serverRevocationSucceeded: false }),
          changePassword: rejectUnavailable,
        }}
      >
        {children}
      </AuthContext.Provider>
    );
  }

  return <ReadyAuthProvider runtime={runtimeResult.runtime}>{children}</ReadyAuthProvider>;
}

function ReadyAuthProvider({
  children,
  runtime,
}: AuthProviderProps & { readonly runtime: BrowserAuthRuntime }) {
  const { session } = runtime;
  const snapshot = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getSnapshot,
  );

  useEffect(() => {
    void session.bootstrap();
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: snapshot.status,
      configurationError: false,
      authenticatedTransport: runtime.authenticatedTransport,
      publicTransport: runtime.publicTransport,
      login: (request, signal) => session.login(request, signal),
      logout: () => session.logout(),
      logoutAll: () => session.logoutAll(),
      changePassword: (request) => session.changePassword(request),
    }),
    [runtime, session, snapshot.status],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}

export function useAuthenticatedTransport(): AuthenticatedHttpTransport {
  const context = useContext(AuthContext);
  if (!context?.authenticatedTransport) {
    throw new Error("Authenticated API transport is unavailable.");
  }
  return context.authenticatedTransport;
}

export function usePublicTransport(): HttpTransport {
  const context = useContext(AuthContext);
  if (!context?.publicTransport) {
    throw new Error("Public API transport is unavailable.");
  }
  return context.publicTransport;
}

function rejectUnavailable(): Promise<never> {
  return Promise.reject(new Error("Authentication configuration is unavailable."));
}
