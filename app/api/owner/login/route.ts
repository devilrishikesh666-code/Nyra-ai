import { NextRequest, NextResponse } from "next/server";
import { verifyTotp } from "@/lib/totp";
import { OWNER_COOKIE, signSession, verifyOwnerToken } from "@/lib/ownerSession";
import { pruneRateLimits, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

/**
 * Two-step owner login.
 * Step 1: OWNER_DASHBOARD_TOKEN. Step 2: 6-digit TOTP code.
 * Success sets an HMAC-signed, httpOnly session cookie — never the raw token.
 */
export async function POST(request: NextRequest) {
  pruneRateLimits();
  const ip = clientIp(request);
  const limit = rateLimit(`owner-login:${ip}`, 5, 15 * 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait 15 minutes." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } }
    );
  }

  if (!process.env.OWNER_DASHBOARD_TOKEN) {
    return NextResponse.json({ error: "Owner access is not configured on this server." }, { status: 503 });
  }
  if (!process.env.OWNER_TOTP_SECRET) {
    return NextResponse.json({ error: "Two-step code is not configured on this server." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid login request." }, { status: 400 });
  }
  const token = (body as { token?: unknown })?.token;
  const totp = (body as { totp?: unknown })?.totp;
  if (typeof token !== "string" || typeof totp !== "string") {
    return NextResponse.json({ error: "Enter your owner token and 6-digit code." }, { status: 400 });
  }

  if (!verifyOwnerToken(token)) {
    return NextResponse.json({ error: "Wrong owner token." }, { status: 401 });
  }
  if (!verifyTotp(totp, process.env.OWNER_TOTP_SECRET)) {
    return NextResponse.json({ error: "Wrong or expired code. Check your authenticator app." }, { status: 401 });
  }

  const session = signSession();
  if (!session) {
    return NextResponse.json({ error: "Owner access is not configured on this server." }, { status: 503 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(OWNER_COOKIE, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 12 * 60 * 60
  });
  return response;
}
