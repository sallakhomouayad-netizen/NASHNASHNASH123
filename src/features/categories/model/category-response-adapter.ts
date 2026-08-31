import { parsePaginationMeta } from "../../../lib/api/adapters/pagination";
import type { CategoryImageUpload, CategoryListResult, CategoryRecord } from "./category";

export function parseCategoryResponse(value: unknown): CategoryRecord {
  const record = asRecord(value, "Category response");
  const id = readPositiveSafeInteger(record.id, "Category id");
  const name = readString(record.name, "Category name");
  const nameAr = readString(record.nameAr, "Category internal name");
  const description = readNullableString(record.description, "Category description");
  const descriptionAr = readNullableString(record.descriptionAr, "Category internal description");
  const sortAt = readFiniteNumber(record.sortAt, "Category order value");
  const image = readNullableHttpUrl(record.image, "Category image");
  const createdAt = readDateTime(record.createdAt, "Category createdAt");
  const updatedAt = readDateTime(record.updatedAt, "Category updatedAt");

  return {
    id,
    name,
    description,
    sortAt,
    image,
    createdAt,
    updatedAt,
    backendSnapshot: {
      nameAr,
      descriptionAr,
    },
  };
}

export function parsePaginatedCategoriesResponse(value: unknown): CategoryListResult {
  const record = asRecord(value, "Paginated Categories response");
  if (!Array.isArray(record.items)) {
    throw new TypeError("Paginated Categories items must be an array.");
  }

  return {
    items: record.items.map((item) => parseCategoryResponse(item)),
    meta: parsePaginationMeta(record.meta),
  };
}


export function parseCategoryImageUploadResponse(value: unknown): CategoryImageUpload {
  const record = asRecord(value, "Category image upload response");
  return {
    path: readString(record.path, "Category image path"),
    url: readHttpUrl(record.url, "Category image URL"),
  };
}

export function isAbsoluteHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.hostname.length > 0 &&
      url.username.length === 0 &&
      url.password.length === 0
    );
  } catch {
    return false;
  }
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function readString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new TypeError(`${label} must be a string.`);
  }
  return value;
}

function readNullableString(value: unknown, label: string): string | null {
  if (value === null) {
    return null;
  }
  return readString(value, label);
}

function readPositiveSafeInteger(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || (value as number) <= 0) {
    throw new TypeError(`${label} must be a positive safe integer.`);
  }
  return value as number;
}

function readFiniteNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
  return value;
}

function readNullableHttpUrl(value: unknown, label: string): string | null {
  if (value === null) {
    return null;
  }
  if (typeof value !== "string" || !isAbsoluteHttpUrl(value)) {
    throw new TypeError(`${label} must be an absolute HTTP(S) URL or null.`);
  }
  return value;
}

function readHttpUrl(value: unknown, label: string): string {
  if (typeof value !== "string" || !isAbsoluteHttpUrl(value)) {
    throw new TypeError(`${label} must be an absolute HTTP(S) URL.`);
  }
  return value;
}

function readDateTime(value: unknown, label: string): string {
  const dateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/u;
  if (typeof value !== "string" || !dateTimePattern.test(value) || !Number.isFinite(Date.parse(value))) {
    throw new TypeError(`${label} must be a valid date-time string.`);
  }
  return value;
}
