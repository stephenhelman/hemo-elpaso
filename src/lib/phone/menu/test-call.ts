/**
 * Start a test call of the draft: the settings admin account only (the route checks canManagePhoneRouting). It rings the
 * test number and nothing else; the number is read here, never taken from the request. What the call says is
 * ./test-webhooks.ts.
 *
 * In capture mode nothing can be called. Outside production the test then counts at once (so the screens can be used in
 * development), and the test number need not be verified, because verifying it needs a real call. In production it never
 * counts.
 */
import { randomUUID } from "node:crypto";
import { AuditAction } from "@prisma/client";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { takeRateLimit } from "@/lib/rate-limit";
import { placeCall, type CreateCall } from "@/lib/twilio/client";
import { twilioConfig, type TwilioConfig } from "@/lib/twilio/config";
import { mayReach, reachFrom } from "@/lib/twilio/mode";
import type { Actor } from "../service";
import { readTestNumber } from "../test-number";
import { checkMenu, type Issue } from "./definition";
import { TEST_PATHS } from "./test-player";
import { signTestToken } from "./test-token";
import { markTested } from "./test-webhooks";

export const TEST_LIMITS = { hour: { max: 6, windowMs: 60 * 60_000 }, day: { max: 20, windowMs: 24 * 60 * 60_000 } } as const;
export const TEST_TOKEN_TTL_MS = 12 * 60_000;
export const TEST_MAX_CALL_SECONDS = 10 * 60;
export const TEST_RING_SECONDS = 30;

export type TestCallError =
  | "bad_request" | "not_found" | "stale" | "incomplete" | "no_test_number" | "test_number_not_yours" | "test_number_unverified"
  | "number_not_allowed" | "rate_limited" | "not_configured" | "call_failed";
export type TestCallResult =
  /** captured: nothing was called. counted: the draft now counts as tested (captured, outside production). */
  | { ok: true; captured: boolean; counted: boolean }
  | { ok: false; error: TestCallError; issues?: Issue[] };
const fail = (error: TestCallError, issues?: Issue[]) => ({ ok: false, error, ...(issues ? { issues } : {}) }) as const;

/** Is "captured mode counts as tested" allowed here? Never in production. */
export const capturedCounts = (env: Record<string, string | undefined> = process.env): boolean => reachFrom(env).mode === "capture" && env.VERCEL_ENV !== "production";

export async function startMenuTest(actor: Actor, input: unknown, deps: { createCall?: CreateCall; now?: Date } = {}): Promise<TestCallResult> {
  const { versionId, revision } = (input ?? {}) as Record<string, unknown>;
  if (typeof versionId !== "string" || !versionId || !Number.isInteger(revision)) return fail("bad_request");
  const row = await prisma.phoneMenuVersion.findFirst({ where: { id: versionId, status: "draft" }, select: { revision: true, definition: true } });
  if (!row) return fail("not_found");
  if (row.revision !== revision) return fail("stale");
  const checked = checkMenu(row.definition, "complete");
  if (!checked.ok) return fail("incomplete", checked.issues);

  const reach = reachFrom(process.env), counts = capturedCounts();
  const number = await readTestNumber();
  if (!number) return fail("no_test_number");
  if (number.ownerId !== actor.id) return fail("test_number_not_yours");
  if (!number.verifiedAt && !counts) return fail("test_number_unverified");
  let config: TwilioConfig | null = null;
  if (reach.mode !== "capture") {
    if (!mayReach(number.number, reach)) return fail("number_not_allowed");
    try {
      config = twilioConfig();
    } catch (e) {
      console.error("[phone menu test] not configured", { reason: e instanceof Error ? e.message : "unknown" });
      return fail("not_configured");
    }
  }
  const now = deps.now ?? new Date();
  if (!(await takeRateLimit(`phone.menu_test.hour.${actor.id}`, TEST_LIMITS.hour, now.getTime()))) return fail("rate_limited");
  if (!(await takeRateLimit(`phone.menu_test.day.${actor.id}`, TEST_LIMITS.day, now.getTime()))) return fail("rate_limited");

  // this replaces any earlier test: its token and call stop working at once
  const testId = randomUUID(), expiresAt = new Date(now.getTime() + TEST_TOKEN_TTL_MS);
  const claimed = await prisma.phoneMenuVersion.updateMany({
    where: { id: versionId, status: "draft", revision: row.revision },
    data: { testId, testRevision: row.revision, testExpiresAt: expiresAt, testCallSid: null },
  });
  if (claimed.count !== 1) return fail("stale");
  await audit({
    actorType: "board", actorPatientId: actor.id, action: AuditAction.PHONE_MENU_TEST_CALL, resourceType: "PhoneMenuVersion", resourceId: versionId, details: "Phone menu test call",
    changes: { versionId, revision: row.revision, testId, numberId: number.id, captured: !config },
  });
  const drop = () => prisma.phoneMenuVersion.updateMany({ where: { id: versionId, testId }, data: { testId: null, testRevision: null, testExpiresAt: null, testCallSid: null } });

  const path = config ? `${TEST_PATHS.answer}?t=${signTestToken({ versionId, revision: row.revision, testId, expiresAt }, config.authToken)}` : TEST_PATHS.answer;
  const placed = await placeCall({ to: number.number, path, ringSeconds: TEST_RING_SECONDS, maxSeconds: TEST_MAX_CALL_SECONDS }, deps.createCall);
  if (!placed.ok) {
    await drop();
    return fail(placed.error);
  }
  if (placed.captured) {
    if (counts) await markTested({ versionId, revision: row.revision, testId, byId: actor.id, captured: true }, now);
    await drop();
    return { ok: true, captured: true, counted: counts };
  }
  // the answer webhook may already have bound it
  await prisma.phoneMenuVersion.updateMany({ where: { id: versionId, testId, testCallSid: null }, data: { testCallSid: placed.sid } });
  return { ok: true, captured: false, counted: false };
}
