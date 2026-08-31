/**
 * Dashboard aggregation is deliberately tiny.
 *
 * The API exposes no aggregates, analytics, orders, revenue or activity feed, so
 * the only honest numbers available are the `meta.totalItems` counts already
 * returned by the list endpoints. Each is read with `pageSize=1`, which is the
 * cheapest possible request that still yields a total — no dataset is ever
 * downloaded to compute a headline figure.
 */

export type MetricState =
  | { readonly status: "loading" }
  | { readonly status: "ok"; readonly value: number }
  | { readonly status: "error"; readonly message: string };

export interface CatalogueTotals {
  readonly products: MetricState;
  readonly categories: MetricState;
  readonly ingredients: MetricState;
}

/**
 * The first page of Categories in their stored display order. This is real
 * catalogue data — the same `sortAt` ordering the public menu uses — not a
 * derived or invented statistic.
 */
export interface MenuOrderEntry {
  readonly id: number;
  readonly name: string;
}

export type MenuOrderState =
  | { readonly status: "loading" }
  | {
      readonly status: "ok";
      readonly entries: readonly MenuOrderEntry[];
      /** Categories beyond the previewed page, if any. */
      readonly remaining: number;
    }
  | { readonly status: "error"; readonly message: string };

export type HealthState =
  | { readonly status: "loading" }
  | { readonly status: "ok"; readonly detail: string }
  | { readonly status: "unreachable"; readonly detail: string };

export function metricValue(metric: MetricState): number | undefined {
  return metric.status === "ok" ? metric.value : undefined;
}

export function formatMetric(metric: MetricState): string {
  switch (metric.status) {
    case "ok":
      return new Intl.NumberFormat("en").format(metric.value);
    case "loading":
      return "—";
    case "error":
      return "—";
  }
}

/**
 * Contextual guidance built strictly from values that actually loaded. When a
 * total is missing, the sentence that would have used it is not produced —
 * nothing is estimated or filled in.
 */
export function buildCatalogueGuidance(totals: CatalogueTotals): string {
  const products = metricValue(totals.products);
  const categories = metricValue(totals.categories);
  const ingredients = metricValue(totals.ingredients);

  if (products === undefined) {
    return "Catalogue totals are unavailable right now. Retry to load them again.";
  }

  if (products === 0) {
    if (categories === 0) {
      return "The catalogue is empty. Start by creating a category, then add your first product to it.";
    }
    return categories === undefined
      ? "No products yet. Create your first product to begin building the menu."
      : `No products yet, but ${formatCount(categories, "category", "categories")} ready. Create your first product to begin building the menu.`;
  }

  const parts = [`The catalogue holds ${formatCount(products, "product", "products")}`];

  if (categories !== undefined) {
    parts.push(`across ${formatCount(categories, "category", "categories")}`);
  }

  const sentence = `${parts.join(" ")}.`;

  if (ingredients === undefined) {
    return sentence;
  }

  return ingredients === 0
    ? `${sentence} The ingredient library is still empty — add ingredients to describe what each product contains.`
    : `${sentence} ${capitalize(formatCount(ingredients, "ingredient", "ingredients"))} available to assign.`;
}

export function formatCount(value: number, singular: string, plural: string): string {
  const formatted = new Intl.NumberFormat("en").format(value);
  return `${formatted} ${value === 1 ? singular : plural}`;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
