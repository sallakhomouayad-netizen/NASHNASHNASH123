import { joinApiUrl, type ApiConfig } from "../config/api-config";
import {
  ApiRequestError,
  normalizeApiError,
  normalizeNetworkError,
  normalizeProtocolError,
} from "../errors/api-error";
import { appendQuery, type QueryParams } from "./query";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type HttpResponseType = "json" | "none";
export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface HttpRequestOptions<TBody = never> {
  readonly path: string;
  readonly method?: HttpMethod;
  readonly query?: QueryParams;
  readonly headers?: HeadersInit;
  readonly body?: TBody | FormData;
  readonly bearerToken?: string;
  readonly credentials?: RequestCredentials;
  readonly signal?: AbortSignal;
  readonly responseType?: HttpResponseType;
}

export interface HttpTransport {
  request<TResponse, TBody = never>(options: HttpRequestOptions<TBody>): Promise<TResponse | undefined>;
}

export function createHttpTransport(config: ApiConfig, fetchImpl: FetchLike = fetch): HttpTransport {
  return {
    request<TResponse, TBody = never>(options: HttpRequestOptions<TBody>) {
      return request<TResponse, TBody>(config, fetchImpl, options);
    },
  };
}

async function request<TResponse, TBody>(
  config: ApiConfig,
  fetchImpl: FetchLike,
  options: HttpRequestOptions<TBody>,
): Promise<TResponse | undefined> {
  const url = appendQuery(joinApiUrl(config.baseUrl, options.path), options.query);
  const headers = new Headers(options.headers);

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  if (options.bearerToken !== undefined) {
    const token = options.bearerToken.trim();
    if (token.length === 0) {
      throw new TypeError("Bearer token must not be empty when provided.");
    }
    headers.set("Authorization", `Bearer ${token}`);
  }

  const requestBody = prepareBody(options.body, headers);
  const init: RequestInit = {
    method: options.method ?? "GET",
    headers,
    ...(requestBody === undefined ? {} : { body: requestBody }),
    ...(options.credentials === undefined ? {} : { credentials: options.credentials }),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  };

  let response: Response;
  try {
    response = await fetchImpl(url, init);
  } catch (cause) {
    throw new ApiRequestError(normalizeNetworkError(cause));
  }

  if (!response.ok) {
    const payload = await readJsonIfAvailable(response);
    throw new ApiRequestError(normalizeApiError(response.status, payload));
  }

  if (response.status === 204 || options.responseType === "none") {
    return undefined;
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!isJsonContentType(contentType)) {
    throw new ApiRequestError(normalizeProtocolError(response.status));
  }

  try {
    return (await response.json()) as TResponse;
  } catch (cause) {
    throw new ApiRequestError(normalizeProtocolError(response.status, cause));
  }
}

function prepareBody<TBody>(body: TBody | FormData | undefined, headers: Headers): BodyInit | undefined {
  if (body === undefined) {
    return undefined;
  }

  if (body instanceof FormData) {
    return body;
  }

  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(body);
  } catch (cause) {
    throw new TypeError("Request body could not be serialized as JSON.", { cause });
  }

  if (serialized === undefined) {
    throw new TypeError("Request body could not be serialized as JSON.");
  }

  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  return serialized;
}

async function readJsonIfAvailable(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!isJsonContentType(contentType)) {
    return undefined;
  }

  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function isJsonContentType(contentType: string): boolean {
  const mediaType = contentType.split(";", 1)[0]?.trim().toLowerCase() ?? "";
  return mediaType === "application/json" || mediaType.endsWith("+json");
}
