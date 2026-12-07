import { NextResponse } from "next/server";
import { getProvider } from "@/lib/provider";

export const runtime = "nodejs";

/** Public health check. Never returns secret values. */
export async function GET() {
  const provider = getProvider();
  return NextResponse.json({
    ok: true,
    provider: provider.provider,
    model: provider.model,
    apiKeyConfigured: provider.apiKeyConfigured,
    uptimeSeconds: Math.round(process.uptime())
  });
}
