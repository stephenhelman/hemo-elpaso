/**
 * Adding, verifying and removing the test number (./test-number.ts). The settings admin account only (the routes check
 * canManagePhoneRouting). It is verified by the same code call as a duty number. Every change is audited without the
 * number and emailed to all four officers.
 */
import { randomInt, randomUUID } from "node:crypto";
import { AuditAction, Prisma } from "@prisma/client";
import { auditData, type ActorType } from "@/lib/audit";
import { inBackground } from "@/lib/background";
import { prisma } from "@/lib/db";
import { placeCall } from "@/lib/twilio/client";
import { hoepNumber } from "@/lib/twilio/config";
import { maskNumber } from "@/lib/twilio/mode";
import { answerChallenge, challengeOpen, startChallenge, type CodeOutcome } from "./change";
import { CODE_DIGITS, VERIFY_CALL_LIMIT, checkDutyNumber, type DutyNumber, type NumberError } from "./definitions";
import { PHONE_PATHS } from "./ivr";
import { TEST_NUMBER_KEY } from "./menu/lines";
import { notifyTestNumber } from "./menu/notify";
import type { Actor } from "./service";
import { asRouting, readTestNumber } from "./test-number";

export type TestNumberError = NumberError | "exists" | "unknown_number" | "not_yours" | "rate_limited" | "call_failed" | "not_configured";
export type TestNumberResult<T = object> = ({ ok: true } & T) | { ok: false; error: TestNumberError };
const fail = (error: TestNumberError) => ({ ok: false, error }) as const;

const record = (actor: { type: ActorType; id: string | null }, action: AuditAction, n: DutyNumber) =>
  auditData({ actorType: actor.type, actorPatientId: actor.id, action, resourceType: "PhoneTestNumber", resourceId: n.id, details: "Phone test number", changes: { numberId: n.id, ownerId: n.ownerId } });
const json = (n: DutyNumber) => n as unknown as Prisma.InputJsonValue;
const lock = (tx: Prisma.TransactionClient) => tx.$queryRaw`SELECT "key" FROM app_settings WHERE "key" = ${TEST_NUMBER_KEY} FOR UPDATE`;
const notice = (kind: "added" | "verified" | "removed", actorName: string, number: string) =>
  inBackground("phone-test-number-notice", () => notifyTestNumber(kind, actorName, maskNumber(number)));

/** There is one. To change it, remove it first. */
export async function addTestNumber(actor: Actor, input: unknown, now = new Date()): Promise<TestNumberResult> {
  const checked = checkDutyNumber(input, hoepNumber());
  if (!checked.ok) return fail(checked.error);
  const n: DutyNumber = { id: randomUUID(), ownerId: actor.id, number: checked.number, addedAt: now.toISOString(), verifiedAt: null, challenge: null };
  const added = await prisma.$transaction(async (tx) => {
    // a damaged row counts as no number, and is replaced
    if (await readTestNumber(tx)) return false;
    await tx.appSetting.upsert({ where: { key: TEST_NUMBER_KEY }, create: { key: TEST_NUMBER_KEY, value: json(n), updatedBy: actor.id }, update: { value: json(n), updatedBy: actor.id } });
    await tx.auditLog.create({ data: record({ type: "board", id: actor.id }, AuditAction.PHONE_NUMBER_ADDED, n) });
    return true;
  });
  if (!added) return fail("exists");
  notice("added", actor.name, n.number);
  return { ok: true };
}

export async function removeTestNumber(actor: Actor, numberId: unknown): Promise<TestNumberResult> {
  const removed = await prisma.$transaction(async (tx) => {
    await lock(tx);
    const n = await readTestNumber(tx);
    if (!n || n.id !== numberId) return null;
    await tx.appSetting.delete({ where: { key: TEST_NUMBER_KEY } });
    await tx.auditLog.create({ data: record({ type: "board", id: actor.id }, AuditAction.PHONE_NUMBER_REMOVED, n) });
    return n;
  });
  if (!removed) return fail("unknown_number");
  notice("removed", actor.name, removed.number);
  return { ok: true };
}

/** Ring it and ask for a code. The code is shown to the admin who asked, and nobody else. */
export async function startTestNumberVerification(actor: Actor, numberId: unknown, now = new Date()): Promise<TestNumberResult<{ code: string; captured: boolean }>> {
  if (typeof numberId !== "string") return fail("unknown_number");
  const recent = await prisma.auditLog.count({
    where: { action: AuditAction.PHONE_VERIFY_CALL, resourceId: numberId, createdAt: { gte: new Date(now.getTime() - VERIFY_CALL_LIMIT.windowMs) } },
  });
  if (recent >= VERIFY_CALL_LIMIT.max) return fail("rate_limited");
  const code = String(randomInt(0, 10 ** CODE_DIGITS)).padStart(CODE_DIGITS, "0");
  const started = await prisma.$transaction(async (tx) => {
    await lock(tx);
    const n = await readTestNumber(tx);
    if (!n || n.id !== numberId) return "unknown_number" as const;
    if (n.ownerId !== actor.id) return "not_yours" as const;
    const r = startChallenge(asRouting(n), n.id, code, now, new Set([n.ownerId]));
    if (!r.ok) return "unknown_number" as const;
    const next = r.routing.numbers[0];
    await tx.appSetting.update({ where: { key: TEST_NUMBER_KEY }, data: { value: json(next), updatedBy: actor.id } });
    await tx.auditLog.create({ data: record({ type: "board", id: actor.id }, AuditAction.PHONE_VERIFY_CALL, next) });
    return next;
  });
  if (typeof started === "string") return fail(started);
  const call = await placeCall({ to: started.number, path: `${PHONE_PATHS.verify}?n=${encodeURIComponent(started.id)}`, maxSeconds: 120 });
  if (!call.ok) return fail(call.error);
  return { ok: true, code, captured: call.captured };
}

export const testNumberWaiting = async (numberId: string, now = new Date()): Promise<boolean> => challengeOpen(asRouting(await readTestNumber()), numberId, now);

/** The digits typed on the called phone (the same webhook as for duty numbers: ./service.ts confirmVerification). */
export async function confirmTestNumber(numberId: string, digits: string, now = new Date()): Promise<CodeOutcome> {
  const done = await prisma.$transaction(async (tx) => {
    await lock(tx);
    const n = await readTestNumber(tx);
    const answer = answerChallenge(asRouting(n), numberId, digits, now);
    if (!answer.change) return { outcome: answer.outcome, verified: null };
    const next = answer.change.routing.numbers[0];
    await tx.appSetting.update({ where: { key: TEST_NUMBER_KEY }, data: { value: json(next) } });
    await tx.auditLog.create({ data: record({ type: "system", id: null }, AuditAction[answer.change.audit.action], next) });
    return { outcome: answer.outcome, verified: answer.outcome === "verified" ? next.number : null };
  });
  if (done.verified) notice("verified", "", done.verified);
  return done.outcome;
}
