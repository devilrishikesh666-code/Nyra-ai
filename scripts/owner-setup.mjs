import { randomBytes } from "node:crypto";

/**
 * Owner two-step setup helper.
 * Run: npm run owner:setup
 * Prints a fresh base32 TOTP secret and an otpauth:// URL to add to an
 * authenticator app. It never writes anything to disk — copy the secret
 * into your server environment as OWNER_TOTP_SECRET yourself.
 * Self-contained (plain Node, no TypeScript imports).
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(bytes) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

const secret = base32Encode(randomBytes(20));
const params = new URLSearchParams({
  secret,
  issuer: "NYRA",
  algorithm: "SHA1",
  digits: "6",
  period: "30"
});
const url = `otpauth://totp/NYRA:Nyra%20Owner?${params.toString()}`;

console.log("NYRA owner two-step setup");
console.log("----------------------------");
console.log("1. Add this secret to your authenticator app, or scan the URL below:");
console.log("");
console.log(`   Secret: ${secret}`);
console.log(`   otpauth URL: ${url}`);
console.log("");
console.log("2. Set it on your server (never commit it):");
console.log(`   OWNER_TOTP_SECRET=${secret}`);
console.log("");
console.log("3. Also set a strong owner token on your server:");
console.log("   OWNER_DASHBOARD_TOKEN=<a long random password>");
console.log("");
console.log("Keep both values private. If you lose the secret, run this again");
console.log("and update the server value — the old codes will stop working.");
