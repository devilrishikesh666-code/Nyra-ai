import { createHmac, timingSafeEqual } from "crypto";

export const OWNER_COOKIE = "nyra_owner";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function hmacKey(): string | null {
  const token = process.env.OWNER_DASHBOARD_TOKEN;
  return token && token.length >= 8 ? token : null;
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

/** Sign a session token. The raw owner token is never used as the cookie. */
export function signSession(): string | null {
  const key = hmacKey();
  if (!key) return null;
  const payload = base64url(JSON.stringify({ exp: Date.now() + SESSION_TTL_MS }));
  const signature = base64url(createHmac("sha256", key).update(payload).digest());
  return `${payload}.${signature}`;
}

/** Verify a session cookie: valid signature and not expired. */
export function verifySession(value: string | undefined | null): boolean {
  const key = hmacKey();
  if (!key || !value) return false;
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return false;
  const expected = base64url(createHmac("sha256", key).update(payload).digest());
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number };
    return typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

/** Constant-time comparison of the owner token against the configured one. */
export function verifyOwnerToken(token: string | undefined | null): boolean {
  const configured = process.env.OWNER_DASHBOARD_TOKEN;
  if (!configured || !token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(configured);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
