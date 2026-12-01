/**
 * The token in a test call's webhook addresses: which draft, which revision, which test, and until when, signed with a
 * key derived from the provider's auth token (so there is no new secret). It carries ids only. Server only.
 * It is in addition to the provider's own request signature (lib/twilio/webhook.ts).
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export interface TestClaims { versionId: string; revision: number; testId: string; expiresAt: Date }

const key = (authToken: string) => createHmac("sha256", authToken).update("hoep.phone.menu-test.v1").digest();
const mac = (payload: string, authToken: string) => createHmac("sha256", key(authToken)).update(payload).digest("base64url");
const TOKEN = /^([0-9a-f-]{36})\.(\d{1,9})\.([0-9a-f-]{36})\.(\d{10})\.([A-Za-z0-9_-]{43})$/;

export function signTestToken(c: TestClaims, authToken: string): string {
  const payload = `${c.versionId}.${c.revision}.${c.testId}.${Math.floor(c.expiresAt.getTime() / 1000)}`;
  return `${payload}.${mac(payload, authToken)}`;
}

/** The claims, or null: damaged, signed with another key, or expired. */
export function readTestToken(token: string | null, authToken: string, now: Date): TestClaims | null {
  const m = TOKEN.exec(token ?? "");
  if (!m) return null;
  const [, versionId, revision, testId, expires, given] = m;
  const want = Buffer.from(mac(`${versionId}.${revision}.${testId}.${expires}`, authToken)), got = Buffer.from(given);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const expiresAt = new Date(Number(expires) * 1000);
  return expiresAt > now ? { versionId, revision: Number(revision), testId, expiresAt } : null;
}
