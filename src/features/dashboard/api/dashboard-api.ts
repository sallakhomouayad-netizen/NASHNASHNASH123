import { asRecord, readString } from "../../../lib/api/adapters/parse";
import type { HttpTransport } from "../../../lib/api/transport/http-transport";
import type { AuthenticatedHttpTransport } from "../../../lib/auth/session/authenticated-transport";
import { createCategoryApi } from "../../categories/api/category-api";
import { createIngredientApi } from "../../ingredients/api/ingredient-api";
import { createProductApi } from "../../products/api/product-api";
import type {
  CatalogueTotals,
  HealthState,
  MenuOrderState,
  MetricState,
} from "../model/dashboard-summary";

/** The cheapest request that still returns a `meta.totalItems`. */
const COUNT_PAGE_SIZE = 1;

/** How many Categories the menu-order panel previews. */
const MENU_ORDER_PAGE_SIZE = 8;

export interface DashboardApi {
  loadCatalogueTotals(signal?: AbortSignal): Promise<CatalogueTotals>;
  loadMenuOrder(signal?: AbortSignal): Promise<MenuOrderState>;
  checkHealth(signal?: AbortSignal): Promise<HealthState>;
}

export function createDashboardApi(
  transport: AuthenticatedHttpTransport,
  publicTransport: HttpTransport,
): DashboardApi {
  const categoryApi = createCategoryApi(transport);
  const ingredientApi = createIngredientApi(transport);
  const productApi = createProductApi(transport);

  return {
    async loadCatalogueTotals(signal) {
      // Independent reads, issued in parallel. `allSettled` keeps one failing
      // domain from blanking the other two.
      const [products, categories, ingredients] = await Promise.allSettled([
        productApi.listProducts({
          page: 1,
          pageSize: COUNT_PAGE_SIZE,
          ...(signal === undefined ? {} : { signal }),
        }),
        categoryApi.listCategories({
          page: 1,
          pageSize: COUNT_PAGE_SIZE,
          ...(signal === undefined ? {} : { signal }),
        }),
        ingredientApi.listIngredients({
          page: 1,
          pageSize: COUNT_PAGE_SIZE,
          ...(signal === undefined ? {} : { signal }),
        }),
      ]);

      return {
        products: toMetric(products, "Products"),
        categories: toMetric(categories, "Categories"),
        ingredients: toMetric(ingredients, "Ingredients"),
      };
    },

    async loadMenuOrder(signal) {
      try {
        const result = await categoryApi.listCategories({
          page: 1,
          pageSize: MENU_ORDER_PAGE_SIZE,
          ...(signal === undefined ? {} : { signal }),
        });

        return {
          status: "ok",
          entries: result.items.map((item) => ({ id: item.id, name: item.name })),
          remaining: Math.max(0, result.meta.totalItems - result.items.length),
        };
      } catch {
        return { status: "error", message: "The menu order could not be loaded." };
      }
    },

    async checkHealth(signal) {
      try {
        const payload = await publicTransport.request<unknown>({
          path: "health",
          ...(signal === undefined ? {} : { signal }),
        });
        const status = readString(asRecord(payload, "Health response").status, "Health status");

        return status.toLowerCase() === "ok"
          ? { status: "ok", detail: "The backend API is responding normally." }
          : {
              status: "unreachable",
              detail: `The backend API reported status "${status}".`,
            };
      } catch {
        return {
          status: "unreachable",
          detail: "The backend API did not respond to the health check.",
        };
      }
    },
  };
}

function toMetric(
  result: PromiseSettledResult<{ readonly meta: { readonly totalItems: number } }>,
  label: string,
): MetricState {
  return result.status === "fulfilled"
    ? { status: "ok", value: result.value.meta.totalItems }
    : { status: "error", message: `${label} could not be counted.` };
}
