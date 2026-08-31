import { ApiRequestError } from "../../api/errors/api-error";
import type {
  AuthApi,
  AuthTokenResponse,
  ChangePasswordRequest,
  LoginRequest,
} from "../../../features/auth/api/auth-api";

export type AuthStatus = "bootstrapping" | "authenticated" | "unauthenticated";

export interface AuthSnapshot {
  readonly status: AuthStatus;
}

export interface LogoutResult {
  readonly serverRevocationSucceeded: boolean;
  readonly error?: unknown;
}

export class AuthSessionUnavailableError extends Error {
  constructor() {
    super("An authenticated session is not available.");
    this.name = "AuthSessionUnavailableError";
  }
}

export interface AuthSessionController {
  getSnapshot(): AuthSnapshot;
  subscribe(listener: () => void): () => void;
  getAccessToken(): string | undefined;
  bootstrap(): Promise<void>;
  login(request: LoginRequest, signal?: AbortSignal): Promise<void>;
  refresh(): Promise<string>;
  recoverAfterUnauthorized(failedAccessToken: string): Promise<string>;
  clearSession(): void;
  clearSessionIfCurrentToken(accessToken: string): void;
  logout(): Promise<LogoutResult>;
  logoutAll(): Promise<LogoutResult>;
  changePassword(request: ChangePasswordRequest): Promise<void>;
}

/**
 * `password-change` is a termination whose backend call has already happened:
 * the change endpoint itself revokes every Admin session, so the barrier only
 * needs to drain in-flight work and drop the local session.
 */
type TerminationKind = "logout" | "logout-all" | "password-change";

export function createAuthSessionController(
  authApi: AuthApi,
): AuthSessionController {
  let snapshot: AuthSnapshot = { status: "bootstrapping" };
  let accessToken: string | undefined;
  let refreshPromise: Promise<string> | undefined;
  const loginOperations = new Set<Promise<void>>();
  let terminationKind: TerminationKind | undefined;
  let terminationPromise: Promise<LogoutResult> | undefined;
  let generation = 0;
  const listeners = new Set<() => void>();

  function isTerminating(): boolean {
    return terminationKind !== undefined;
  }

  function publish(status: AuthStatus): void {
    if (snapshot.status === status) {
      return;
    }
    snapshot = { status };
    for (const listener of listeners) {
      listener();
    }
  }

  function applyTokens(tokens: AuthTokenResponse): string {
    accessToken = tokens.accessToken;
    if (!isTerminating()) {
      publish("authenticated");
    }
    return tokens.accessToken;
  }

  function clearLocalSession(): void {
    generation += 1;
    accessToken = undefined;
    refreshPromise = undefined;
    publish("unauthenticated");
  }

  async function waitForOperation(
    operation: Promise<unknown> | undefined,
  ): Promise<void> {
    if (!operation) {
      return;
    }

    try {
      await operation;
    } catch {
      // Session termination still proceeds so the backend can clear its cookie.
    }
  }

  async function performRefresh(): Promise<string> {
    if (isTerminating()) {
      throw new AuthSessionUnavailableError();
    }

    if (refreshPromise) {
      return refreshPromise;
    }

    const refreshGeneration = generation;
    const operation = authApi
      .refresh()
      .then((tokens) => {
        if (generation !== refreshGeneration) {
          throw new AuthSessionUnavailableError();
        }
        return applyTokens(tokens);
      })
      .catch((error: unknown) => {
        if (generation === refreshGeneration) {
          clearLocalSession();
        }
        throw error;
      })
      .finally(() => {
        if (refreshPromise === operation) {
          refreshPromise = undefined;
        }
      });

    refreshPromise = operation;
    return operation;
  }

  function performLogin(request: LoginRequest, signal?: AbortSignal): Promise<void> {
    if (isTerminating()) {
      return Promise.reject(new AuthSessionUnavailableError());
    }

    const loginGeneration = generation;
    const operation = authApi
      .login(request, signal)
      .then((tokens) => {
        if (generation !== loginGeneration) {
          throw new AuthSessionUnavailableError();
        }

        applyTokens(tokens);
        if (isTerminating()) {
          throw new AuthSessionUnavailableError();
        }
      })
      .finally(() => {
        loginOperations.delete(operation);
      });

    loginOperations.add(operation);
    return operation;
  }

  function recoverAfterUnauthorizedInternal(failedAccessToken: string): Promise<string> {
    if (isTerminating() || snapshot.status !== "authenticated" || !accessToken) {
      return Promise.reject(new AuthSessionUnavailableError());
    }

    if (accessToken !== failedAccessToken) {
      return Promise.resolve(accessToken);
    }

    return performRefresh();
  }

  function beginTermination(kind: TerminationKind): Promise<LogoutResult> {
    if (terminationPromise) {
      if (terminationKind === kind) {
        return terminationPromise;
      }

      return Promise.resolve({
        serverRevocationSucceeded: false,
        error: new AuthSessionUnavailableError(),
      });
    }

    // Establish the barrier synchronously before any await can yield. New refresh,
    // login, recovery, bootstrap, and authenticated requests are blocked from here.
    const pendingRefresh = refreshPromise;
    const pendingLogins = [...loginOperations];
    terminationKind = kind;

    const operation = (async (): Promise<LogoutResult> => {
      await Promise.all([
        waitForOperation(pendingRefresh),
        ...pendingLogins.map(waitForOperation),
      ]);

      if (kind === "password-change") {
        return { serverRevocationSucceeded: true };
      }

      if (kind === "logout") {
        try {
          await authApi.logout();
          return { serverRevocationSucceeded: true };
        } catch (error) {
          return { serverRevocationSucceeded: false, error };
        }
      }

      const token = accessToken;
      if (!token) {
        return {
          serverRevocationSucceeded: false,
          error: new AuthSessionUnavailableError(),
        };
      }

      try {
        await authApi.logoutAll(token);
        return { serverRevocationSucceeded: true };
      } catch (error) {
        return { serverRevocationSucceeded: false, error };
      }
    })().finally(() => {
      clearLocalSession();
      if (terminationPromise === operation) {
        terminationPromise = undefined;
        terminationKind = undefined;
      }
    });

    terminationPromise = operation;
    return operation;
  }

  return {
    getSnapshot() {
      return snapshot;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getAccessToken() {
      return isTerminating() ? undefined : accessToken;
    },

    async bootstrap() {
      if (snapshot.status !== "bootstrapping" || isTerminating()) {
        return;
      }

      try {
        await performRefresh();
      } catch {
        // performRefresh already transitions terminal bootstrap failures to unauthenticated.
      }
    },

    login: performLogin,

    refresh: performRefresh,

    recoverAfterUnauthorized: recoverAfterUnauthorizedInternal,

    clearSession() {
      clearLocalSession();
    },

    clearSessionIfCurrentToken(failedAccessToken) {
      if (accessToken === failedAccessToken) {
        clearLocalSession();
      }
    },

    logout() {
      return beginTermination("logout");
    },

    logoutAll() {
      return beginTermination("logout-all");
    },

    async changePassword(request) {
      if (isTerminating() || snapshot.status !== "authenticated") {
        throw new AuthSessionUnavailableError();
      }

      const token = accessToken;
      if (!token) {
        throw new AuthSessionUnavailableError();
      }

      try {
        await authApi.changePassword(request, token);
      } catch (error) {
        // A 401 here can mean an expired access token rather than a rejected
        // verification token, so recover once and retry exactly once. A failure
        // leaves the session intact so the user can correct the input.
        if (!isUnauthorized(error)) {
          throw error;
        }
        const recoveredToken = await recoverAfterUnauthorizedInternal(token);
        await authApi.changePassword(request, recoveredToken);
      }

      // The backend has revoked every session; drop the local one under the
      // same barrier that logout uses so no late refresh can revive it.
      await beginTermination("password-change");
    },
  };
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiRequestError && error.details.status === 401;
}
