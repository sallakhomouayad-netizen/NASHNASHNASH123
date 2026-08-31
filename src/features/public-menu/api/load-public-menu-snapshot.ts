import {
  ApiRequestError,
  normalizeProtocolError,
} from "../../../lib/api/errors/api-error";
import { createPublicMenuSnapshot } from "../mappers/map-public-menu";
import type { PublicMenuSnapshot } from "../model/public-menu-snapshot";
import type { PublicMenuLanguage } from "./public-menu-dto";
import type { PublicMenuApi } from "./public-menu-api";

/**
 * Production Public initial load: two independent reads in parallel, never one
 * Product request per Category.
 */
export async function loadPublicMenuSnapshot(
  api: PublicMenuApi,
  language: PublicMenuLanguage,
  signal?: AbortSignal,
): Promise<PublicMenuSnapshot> {
  const context = signal === undefined ? { language } : { language, signal };
  const [categories, products] = await Promise.all([
    api.getPublicCategories(context),
    api.getPublicProducts(context),
  ]);

  try {
    return createPublicMenuSnapshot(categories, products);
  } catch (cause) {
    throw new ApiRequestError(normalizeProtocolError(200, cause));
  }
}
