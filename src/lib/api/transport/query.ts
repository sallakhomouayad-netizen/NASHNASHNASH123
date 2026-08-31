export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Null and undefined are intentionally omitted because the current API has no null-valued query contract. */
export function serializeQuery(query: QueryParams | undefined): string {
  if (!query) {
    return "";
  }

  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }

    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new TypeError(`Query parameter "${key}" must be a finite number.`);
    }

    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
      throw new TypeError(`Query parameter "${key}" must be a string, number, boolean, null, or undefined.`);
    }

    params.append(key, String(value));
  }

  return params.toString();
}

export function appendQuery(url: string, query: QueryParams | undefined): string {
  const serialized = serializeQuery(query);
  return serialized.length > 0 ? `${url}?${serialized}` : url;
}
