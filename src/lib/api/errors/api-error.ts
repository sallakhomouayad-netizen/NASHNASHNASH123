export type ApiFailureKind = "api" | "network" | "protocol";

export interface ApiFieldError {
  readonly field: string;
  readonly code?: string;
  readonly message?: string;
}

export interface NormalizedApiError {
  readonly kind: ApiFailureKind;
  readonly status: number;
  readonly code?: string;
  readonly message: string;
  readonly fieldErrors: readonly ApiFieldError[];
  readonly cause?: unknown;
}

export class ApiRequestError extends Error {
  readonly details: NormalizedApiError;

  constructor(details: NormalizedApiError) {
    super(details.message);
    this.name = "ApiRequestError";
    this.details = details;
  }
}

const DEFAULT_API_ERROR_MESSAGE = "The API request failed.";
const DEFAULT_NETWORK_ERROR_MESSAGE = "The API could not be reached.";
const DEFAULT_PROTOCOL_ERROR_MESSAGE = "The API returned an unexpected response.";

export function normalizeApiError(status: number, payload: unknown): NormalizedApiError {
  const record = asRecord(payload);
  const code = readNonEmptyString(record?.code);
  const message = readNonEmptyString(record?.message) ?? DEFAULT_API_ERROR_MESSAGE;

  return {
    kind: "api",
    status: normalizeStatus(status),
    ...(code ? { code } : {}),
    message,
    fieldErrors: normalizeFieldErrors(record?.errors),
  };
}

export function normalizeNetworkError(cause: unknown): NormalizedApiError {
  return {
    kind: "network",
    status: 0,
    message: DEFAULT_NETWORK_ERROR_MESSAGE,
    fieldErrors: [],
    cause,
  };
}

export function normalizeProtocolError(status: number, cause?: unknown): NormalizedApiError {
  return {
    kind: "protocol",
    status: normalizeStatus(status),
    message: DEFAULT_PROTOCOL_ERROR_MESSAGE,
    fieldErrors: [],
    ...(cause === undefined ? {} : { cause }),
  };
}

function normalizeFieldErrors(value: unknown): readonly ApiFieldError[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const errors: ApiFieldError[] = [];

  for (const item of value) {
    const record = asRecord(item);
    const field = readNonEmptyString(record?.field);
    if (!field) {
      continue;
    }

    const code = readNonEmptyString(record?.code);
    const message = readNonEmptyString(record?.message);
    errors.push({
      field,
      ...(code ? { code } : {}),
      ...(message ? { message } : {}),
    });
  }

  return errors;
}

function normalizeStatus(status: number): number {
  return Number.isInteger(status) && status >= 0 ? status : 0;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function readNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
