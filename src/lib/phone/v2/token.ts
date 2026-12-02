/**
 * The token in every webhook address of a call on the new menu: `m=<versionId>.<expires>.<mac>`. It pins WHICH menu
 * version the call plays (words and structure) for the whole call, however long and whatever is approved or rolled back
 * meanwhile. Signed with a key derived from the provider's auth token under its OWN domain, so it is not the test-call
 * token's key (./menu/test-token.ts): a test token is refused here and a call token there. It carries one id and a time.
 * It is in addition to the provider's own request signature (lib/twilio/webhook.ts). Server only.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export interface CallClaims { versionId: string; expiresAt: Date }

/** A call may ring for up to an hour (MAX_CALL_SECONDS) and still go on to voicemail afterwards. */
export const CALL_TOKEN_SECONDS = 3 * 3600;

const key = (authToken: string) => createHmac("sha256", authToken).update("hoep.phone.menu-call.v1").digest();
const mac = (payload: string, authToken: string) => createHmac("sha256", key(authToken)).update(payload).digest("base64url");
const TOKEN = /^([0-9a-f-]{36})\.(\d{10})\.([A-Za-z0-9_-]{43})$/;

export function signCallToken(c: CallClaims, authToken: string): string {
  const payload = `${c.versionId}.${Math.floor(c.expiresAt.getTime() / 1000)}`;
  return `${payload}.${mac(payload, authToken)}`;
}

/** A fresh token for a call arriving `now`. */
export const newCallToken = (versionId: string, authToken: string, now: Date): string =>
  signCallToken({ versionId, expiresAt: new Date(now.getTime() + CALL_TOKEN_SECONDS * 1000) }, authToken);

/** The claims, or null: damaged, signed with another key (including a test token's), or expired. */
export function readCallToken(token: string | null, authToken: string, now: Date): CallClaims | null {
  const m = TOKEN.exec(token ?? "");
  if (!m) return null;
  const [, versionId, expires, given] = m;
  const want = Buffer.from(mac(`${versionId}.${expires}`, authToken)), got = Buffer.from(given);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const expiresAt = new Date(Number(expires) * 1000);
  return expiresAt > now ? { versionId, expiresAt } : null;
}
