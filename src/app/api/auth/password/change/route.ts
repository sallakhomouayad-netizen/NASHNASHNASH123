import type { NextRequest } from "next/server";
import { handleAuthRelayRoute } from "@/lib/auth/relay/relay-route";

export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return handleAuthRelayRoute("password-change", request);
}
