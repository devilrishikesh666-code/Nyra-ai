import { NextRequest, NextResponse } from "next/server";
import { getProvider } from "@/lib/provider";
import { loadMemory } from "@/lib/memory";
import { OWNER_COOKIE, verifySession } from "@/lib/ownerSession";

export const runtime = "nodejs";

/** Owner status — session cookie required. No secrets are returned. */
export async function GET(request: NextRequest) {
  if (!verifySession(request.cookies.get(OWNER_COOKIE)?.value)) {
    return NextResponse.json({ error: "Not signed in as owner." }, { status: 401 });
  }
  const provider = getProvider();
  const memory = await loadMemory();
  return NextResponse.json({
    ok: true,
    provider: provider.provider,
    model: provider.model,
    apiKeyConfigured: provider.apiKeyConfigured,
    facts: memory.facts,
    factCount: Object.keys(memory.facts).length,
    turns: memory.turns.slice(-10),
    turnCount: memory.turns.length,
    uptimeSeconds: Math.round(process.uptime())
  });
}
