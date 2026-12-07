import { NextRequest, NextResponse } from "next/server";
import { clearMemory } from "@/lib/memory";
import { OWNER_COOKIE, verifySession } from "@/lib/ownerSession";

export const runtime = "nodejs";

/** Clear all stored memory (facts + turns). Session cookie required. */
export async function DELETE(request: NextRequest) {
  if (!verifySession(request.cookies.get(OWNER_COOKIE)?.value)) {
    return NextResponse.json({ error: "Not signed in as owner." }, { status: 401 });
  }
  await clearMemory();
  return NextResponse.json({ ok: true });
}
