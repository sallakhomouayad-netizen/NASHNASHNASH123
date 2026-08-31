import {
  ApiRequestError,
  normalizeProtocolError,
} from "../../../lib/api/errors/api-error";
import type { HttpTransport } from "../../../lib/api/transport/http-transport";
import type { PublicMenuCategory } from "../model/public-menu-category";
import type { PublicMenuProduct } from "../model/public-menu-product";
import {
  mapPublicMenuCategory,
  mapPublicMenuProduct,
} from "../mappers/map-public-menu";
import { parseMenuCategoryArray } from "../mappers/parse-menu-category";
import {
  parseMenuProduct,
  parseMenuProductArray,
} from "../mappers/parse-menu-product";
import {
  assertPublicMenuLanguage,
  normalizePublicMenuSearch,
  PUBLIC_MENU_ENDPOINTS,
  publicMenuProductPath,
  publicMenuProductsByCategoryPath,
} from "./public-menu-endpoints";
import type { PublicMenuLanguage } from "./public-menu-dto";

export interface PublicMenuRequestContext {
  readonly language: PublicMenuLanguage;
  readonly signal?: AbortSignal;
}

export interface PublicMenuProductListOptions extends PublicMenuRequestContext {
  readonly search?: string;
}

export interface PublicMenuApi {
  getPublicCategories(
    context: PublicMenuRequestContext,
  ): Promise<readonly PublicMenuCategory[]>;
  getPublicProducts(
    options: PublicMenuProductListOptions,
  ): Promise<readonly PublicMenuProduct[]>;
  getPublicProductsByCategory(
    categoryId: number,
    context: PublicMenuRequestContext,
  ): Promise<readonly PublicMenuProduct[]>;
  getPublicProduct(
    productId: number,
    context: PublicMenuRequestContext,
  ): Promise<PublicMenuProduct>;
}

/**
 * Creates the unauthenticated Public Menu client over a generic transport.
 * No method accepts or forwards Admin auth/session state.
 */
export function createPublicMenuApi(transport: HttpTransport): PublicMenuApi {
  function requestHeaders(language: PublicMenuLanguage): HeadersInit {
    return { "Accept-Language": assertPublicMenuLanguage(language) };
  }

  return {
    async getPublicCategories(context) {
      const payload = await transport.request<unknown>({
        path: PUBLIC_MENU_ENDPOINTS.categories,
        headers: requestHeaders(context.language),
        credentials: "omit",
        signal: context.signal,
      });

      return parseSuccessfulPayload(payload, parseMenuCategoryArray).map(
        mapPublicMenuCategory,
      );
    },

    async getPublicProducts(options) {
      const search = normalizePublicMenuSearch(options.search);
      const payload = await transport.request<unknown>({
        path: PUBLIC_MENU_ENDPOINTS.products,
        headers: requestHeaders(options.language),
        credentials: "omit",
        query: search === undefined ? undefined : { search },
        signal: options.signal,
      });

      return parseSuccessfulPayload(payload, parseMenuProductArray).map(
        mapPublicMenuProduct,
      );
    },

    async getPublicProductsByCategory(categoryId, context) {
      const payload = await transport.request<unknown>({
        path: publicMenuProductsByCategoryPath(categoryId),
        headers: requestHeaders(context.language),
        credentials: "omit",
        signal: context.signal,
      });

      return parseSuccessfulPayload(payload, parseMenuProductArray).map(
        mapPublicMenuProduct,
      );
    },

    async getPublicProduct(productId, context) {
      const payload = await transport.request<unknown>({
        path: publicMenuProductPath(productId),
        headers: requestHeaders(context.language),
        credentials: "omit",
        signal: context.signal,
      });

      return mapPublicMenuProduct(
        parseSuccessfulPayload(payload, parseMenuProduct),
      );
    },
  };
}

function parseSuccessfulPayload<T>(
  payload: unknown,
  parser: (value: unknown) => T,
): T {
  try {
    return parser(payload);
  } catch (cause) {
    throw new ApiRequestError(normalizeProtocolError(200, cause));
  }
}
