import { ApiRequestError } from "../../api/errors/api-error";
import type {
  HttpRequestOptions,
  HttpTransport,
} from "../../api/transport/http-transport";
import {
  AuthSessionUnavailableError,
  type AuthSessionController,
} from "./session-controller";

export type AuthenticatedRequestOptions<TBody = never> = Omit<
  HttpRequestOptions<TBody>,
  "bearerToken"
>;

export interface AuthenticatedHttpTransport {
  request<TResponse, TBody = never>(
    options: AuthenticatedRequestOptions<TBody>,
  ): Promise<TResponse | undefined>;
}

export function createAuthenticatedHttpTransport(
  transport: HttpTransport,
  session: AuthSessionController,
): AuthenticatedHttpTransport {
  return {
    async request<TResponse, TBody = never>(options: AuthenticatedRequestOptions<TBody>) {
      const initialToken = session.getAccessToken();
      if (!initialToken) {
        throw new AuthSessionUnavailableError();
      }

      try {
        return await transport.request<TResponse, TBody>({
          ...options,
          bearerToken: initialToken,
        });
      } catch (error) {
        if (!isUnauthorized(error)) {
          throw error;
        }
      }

      const recoveredToken = await session.recoverAfterUnauthorized(initialToken);

      try {
        return await transport.request<TResponse, TBody>({
          ...options,
          bearerToken: recoveredToken,
        });
      } catch (error) {
        if (isUnauthorized(error)) {
          session.clearSessionIfCurrentToken(recoveredToken);
        }
        throw error;
      }
    },
  };
}

function isUnauthorized(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError && error.details.status === 401;
}
