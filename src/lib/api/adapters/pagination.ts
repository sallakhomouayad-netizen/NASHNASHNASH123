export interface PaginationMeta {
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
}

export function parsePaginationMeta(value: unknown): PaginationMeta {
  const record = asRecord(value, "Pagination metadata");
  const page = readSafeInteger(record.page, "Pagination page", 1);
  const pageSize = readSafeInteger(record.pageSize, "Pagination pageSize", 1);
  const totalItems = readSafeInteger(record.totalItems, "Pagination totalItems", 0);
  const totalPages = readSafeInteger(record.totalPages, "Pagination totalPages", 0);

  if (pageSize > 100) {
    throw new TypeError("Pagination pageSize must not exceed 100.");
  }

  return { page, pageSize, totalItems, totalPages };
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function readSafeInteger(value: unknown, label: string, minimum: number): number {
  if (!Number.isSafeInteger(value) || (value as number) < minimum) {
    throw new TypeError(`${label} must be a safe integer greater than or equal to ${minimum}.`);
  }
  return value as number;
}
