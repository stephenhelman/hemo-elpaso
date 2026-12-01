/**
 * What the provider asks while a test call of a draft runs (app/api/twilio/voice/menu-test/*, behind the signature
 * check). A signed request proves it came from the provider, not that the test still stands, so EVERY step checks again:
 *   the token (signature, expiry) · the draft is still a draft · the same revision · the same test (a newer test ends
 *   this one) · the same call (CallSid) · the number on the call is the verified test number · the menu is complete
 * Anything else ends the call with a notice.
 *
 * Reads only the draft, the line settings, the test number and board members' roles. Writes only the draft's test fields
 * and the audit log: no family data, no voicemail or call rows, no email. Works while the phone system is off.
 */
import { AuditAction } from "@prisma/client";
import { auditData } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { hoepNumber } from "@/lib/twilio/config";
import type { VoiceTwiml } from "@/lib/twilio/twiml";
import { parseRouting } from "../definitions";
import { boardPeople } from "../store";
import { readTestNumber } from "../test-number";
import { checkMenu, type MenuDefinition, type MenuLang } from "./definition";
import { lineDestination, lineSettings } from "./lines";
import { readLineSources } from "./store";
import { languageOf, testAnswer, testLanguageAgain, testMenu, testOption, testStale, type Position, type Ringing } from "./test-player";
import { readTestToken } from "./test-token";

export interface TestRequest {
  /** The signed POST fields. */
  params: Record<string, string>;
  query: URLSearchParams;
  /** The provider's auth token: the test token's key is derived from it. */
  authToken: string;
  now?: Date;
}
const CALL_SID = /^CA[0-9a-fA-F]{32}$/;

interface Allowed { menu: MenuDefinition; versionId: string; revision: number; testId: string; ownerId: string; token: string }

async function allowed(req: TestRequest): Promise<Allowed | null> {
  const now = req.now ?? new Date();
  const token = req.query.get("t");
  const claims = readTestToken(token, req.authToken, now);
  if (!claims) return null;
  const row = await prisma.phoneMenuVersion.findUnique({ where: { id: claims.versionId } });
  if (!row || row.status !== "draft" || row.revision !== claims.revision || row.testId !== claims.testId || row.testRevision !== claims.revision) return null;
  if (!row.testExpiresAt || row.testExpiresAt <= now) return null;
  const number = await readTestNumber();
  if (!number?.verifiedAt || req.params.To !== number.number) return null;
  const callSid = req.params.CallSid ?? "";
  if (!CALL_SID.test(callSid)) return null;
  // the first call to arrive for this test is the only one
  if (!row.testCallSid) await prisma.phoneMenuVersion.updateMany({ where: { id: row.id, testId: claims.testId, testCallSid: null }, data: { testCallSid: callSid } });
  const bound = row.testCallSid ?? (await prisma.phoneMenuVersion.findUnique({ where: { id: row.id }, select: { testCallSid: true } }))?.testCallSid;
  if (bound !== callSid) return null;
  const checked = checkMenu(row.definition, "complete");
  return checked.ok ? { menu: checked.menu, versionId: row.id, revision: row.revision, testId: claims.testId, ownerId: number.ownerId, token: token! } : null;
}

/**
 * Note that this revision was heard by a test call. Once per revision, and only while that test is still the draft's
 * current one: a draft saved meanwhile stays untested.
 */
export async function markTested(i: { versionId: string; revision: number; testId: string; byId: string; language?: MenuLang; captured?: boolean }, now = new Date()): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const done = await tx.phoneMenuVersion.updateMany({
      where: { id: i.versionId, status: "draft", revision: i.revision, testId: i.testId, OR: [{ testedRevision: null }, { testedRevision: { not: i.revision } }] },
      data: { testedRevision: i.revision, testedById: i.byId, testedAt: now },
    });
    if (done.count !== 1) return;
    await tx.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: i.byId, action: AuditAction.PHONE_MENU_TESTED, resourceType: "PhoneMenuVersion", resourceId: i.versionId, details: "Phone menu draft tested",
        changes: { versionId: i.versionId, revision: i.revision, testId: i.testId, language: i.language ?? null, captured: !!i.captured },
      }),
    });
  });
}

const count = (v: string | null) => (v && /^\d{1,3}$/.test(v) ? Math.max(1, Number(v)) : 1);
const position = (a: Allowed, req: TestRequest): Position => ({ token: a.token, round: count(req.query.get("r")) });

export async function answerTest(req: TestRequest): Promise<VoiceTwiml> {
  const a = await allowed(req);
  return a ? testAnswer(a.token) : testStale();
}

/** Pressing 1 or 2 shows a person is listening: this revision counts as tested. One language is enough. */
export async function languageTest(req: TestRequest): Promise<VoiceTwiml> {
  const a = await allowed(req);
  if (!a) return testStale();
  const language = languageOf(req.params.Digits);
  if (!language) return testLanguageAgain(position(a, req), req.params.Digits, count(req.query.get("n")));
  await markTested({ versionId: a.versionId, revision: a.revision, testId: a.testId, byId: a.ownerId, language }, req.now);
  return testMenu(a.menu, language, position(a, req));
}

export async function optionTest(req: TestRequest): Promise<VoiceTwiml> {
  const a = await allowed(req);
  const language = req.query.get("l");
  if (!a || (language !== "en" && language !== "es")) return testStale();
  const ringing = async (optionId: string): Promise<Ringing> => {
    const [sources, people] = await Promise.all([readLineSources(), boardPeople()]);
    const to = lineDestination(lineSettings(sources, optionId, language), parseRouting(sources.routing), new Set(people.map((p) => p.id)), req.now ?? new Date(), hoepNumber());
    return to.ring ? "open" : to.reason === "closed" ? "closed" : "nobody";
  };
  return testOption(a.menu, language, position(a, req), req.params.Digits, count(req.query.get("m")), ringing);
}
