import { createHash, createHmac, createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "crypto";

/**
 * Keyed hashing and the hint-cookie cipher. In production a missing key THROWS (never a weak fallback); outside
 * production a fixed, clearly-named key is used so local runs work.
 */
function hmacKey(): string {
  const k = process.env.SIGNIN_HMAC_KEY;
  if (k) return k;
  if (process.env.NODE_ENV === "production") throw new Error("SIGNIN_HMAC_KEY is not set");
  return "dev-only-signin-hmac-key";
}

/** One-way, keyed. `kind` keeps an email hash and an IP hash of the same string from ever being equal. */
export function hmacOf(kind: "email" | "ip", value: string): string {
  return createHmac("sha256", hmacKey()).update(`${kind}:${value}`).digest("hex");
}

/** Normalized form used everywhere in the gate: trimmed, lowercased. "" when it can't be an address. */
export function normalizeAddress(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const e = raw.trim().toLowerCase();
  return e.length <= 254 && /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[^\s@<>()",;:\\]+$/.test(e) ? e : "";
}

export function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (fwd || headers.get("x-real-ip") || "unknown").slice(0, 64);
}

/** Constant-time check of an "Authorization: Bearer <secret>" header. A missing/empty configured secret never matches. */
export function bearerMatches(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  const m = /^Bearer (.+)$/.exec(header);
  if (!m) return false;
  const a = createHash("sha256").update(m[1]).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

function cookieKey(): Buffer {
  const hex = process.env.SIGNIN_COOKIE_KEY;
  if (!hex) {
    if (process.env.NODE_ENV === "production") throw new Error("SIGNIN_COOKIE_KEY is not set");
    return createHash("sha256").update("dev-only-signin-cookie-key").digest();
  }
  const buf = Buffer.from(hex, "hex");
  if (buf.length !== 32) throw new Error("SIGNIN_COOKIE_KEY must be 32 bytes (64 hex chars)");
  return buf;
}

/** AES-256-GCM, format base64(iv).base64(tag).base64(data). */
export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cookieKey(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

export function open(sealed: string | undefined): string | null {
  if (!sealed) return null;
  try {
    const [iv, tag, data] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = createDecipheriv("aes-256-gcm", cookieKey(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
