import { NextResponse } from "next/server";
import { OWNER_COOKIE } from "@/lib/ownerSession";

export const runtime = "nodejs";

/** Log out: clear the owner session cookie. */
export async function GET() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(OWNER_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0
  });
  return response;
}
