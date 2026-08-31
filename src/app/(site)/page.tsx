import { PublicMenuExperience } from "@/components/menu/PublicMenuExperience";
import { loadPublicMenuSnapshot } from "@/features/public-menu/api/load-public-menu-snapshot";
import { resolvePublicMenuApiBaseUrl } from "@/features/public-menu/api/public-menu-runtime-config";
import { createPublicMenuServerApi } from "@/features/public-menu/api/public-menu-server-api";
import { createPublicMenuPresentation } from "@/features/public-menu/presentation/public-menu-presentation";

/** The catalogue is request-time server data and must never become a static export. */
export const dynamic = "force-dynamic";

/**
 * Production Public Menu flow:
 * Backend JSON → Phase 3 parser/model → presentation boundary → NASH UI.
 * Exactly Categories + all available Products are loaded in parallel by
 * `loadPublicMenuSnapshot`; no client fetch waterfall or per-Category N+1 exists.
 */
export default async function MenuPage() {
  let presentation: ReturnType<typeof createPublicMenuPresentation> | null =
    null;

  try {
    const baseUrl = resolvePublicMenuApiBaseUrl({
      API_BASE_URL: process.env.API_BASE_URL,
      NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
    });
    const api = createPublicMenuServerApi({ baseUrl });
    const snapshot = await loadPublicMenuSnapshot(api, "en");
    presentation = createPublicMenuPresentation(snapshot);
  } catch {
    // Runtime configuration, network, HTTP and protocol failures all receive the
    // same safe branded recovery surface. The hardcoded catalogue is never used
    // as a silent runtime fallback.
    presentation = null;
  }

  return <PublicMenuExperience presentation={presentation} />;
}
