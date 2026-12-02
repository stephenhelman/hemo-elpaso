/**
 * Who a ring option rings, for a caller of one language, at this moment. Read LIVE on every call: duty, backups, hours, the
 * person's eligibility and their own settings are not pinned to the menu version.
 *
 *   the line      its hours (menu/lines.ts). A line closed by its OWN hours, or whose hours can't be read, rings NOBODY: not
 *                 the person on duty and not a backup.
 *   tier 1        the line's effective duty number (menu/lines.ts lineDestination): listed, verified, not HOEP's own number,
 *                 its owner on the board. Then the owner's facts (../members.ts): board role, current pledge, a verified
 *                 number, and canRing (../eligibility.ts) for the caller's language: "available" on, within their own
 *                 hours, tagged with that language. Rings the ASSIGNED duty number.
 *   tier 2        the line's backups (menu/backups.ts), one at a time, from a position that rotates between calls
 *                 (./rotation.ts). Each must pass the SAME canRing for the caller's language, must not be the duty owner, and
 *                 is rung on their OWN chosen ring number (ringNumber). An ineligible backup is skipped, never rung.
 *
 * An ineligible duty person goes straight to the backups. The preflight panel asks the same code, so "would ring right now"
 * and what a call does cannot disagree. Numbers are never logged. A failure to read anything THROWS: the call flow then
 * rings the fallback number (before the first leg) or goes to voicemail (between legs).
 */
import { hoepNumber } from "@/lib/twilio/config";
import { isOpenAt, parseRouting, type Routing } from "../definitions";
import { canRing, ringGaps, ringNumber, type Gap } from "../eligibility";
import { memberFactsMany, type Member } from "../members";
import { boardPeople, type BoardPerson } from "../store";
import { BACKUP, readBackups, rotated } from "../menu/backups";
import type { MenuLang } from "../menu/definition";
import { lineDestination, lineSettings, type LineProblem, type LineSources } from "../menu/lines";
import { readLineSources } from "../menu/store";
import { listStamp } from "./ring-state";
import { advanceRotation } from "./rotation";

export interface Candidate { numberId: string; number: string; ownerId: string; tier: 1 | 2 }
/** Why somebody is not rung. The line's own settings first, then the person's (./preflight.ts sorts them). */
export type RingWhy = LineProblem | "closed" | Gap | "language" | "is_duty";
export type Resolved = { candidates: Candidate[]; why: null } | { candidates: []; why: RingWhy };

export interface RingDeps {
  sources: () => Promise<LineSources>;
  people: () => Promise<BoardPerson[]>;
  /** Facts about these people, in as few queries as possible (a call must not wait between legs). */
  members: (ids: string[], routing: Routing, boardIds: ReadonlySet<string>) => Promise<Map<string, Member>>;
  hoep: () => string | null;
  /** The rotation counter before this call. Only a call that enters tier 2 asks. */
  advance: (optionId: string, language: MenuLang) => Promise<number>;
}
export const ringDeps = (): RingDeps => ({
  sources: () => readLineSources(), people: () => boardPeople(), members: (ids, routing, boardIds) => memberFactsMany(ids, routing, boardIds), hoep: hoepNumber,
  advance: (optionId, language) => advanceRotation(optionId, language),
});

// ── one reading of everything a decision needs ───────────────────────────────────────────────────────────────────
interface Plan {
  routing: Routing;
  hoep: string | null;
  names: Map<string, string>;
  /** The line itself is closed: nobody is rung, duty or backup. */
  blocked: RingWhy | null;
  duty: { candidate: Candidate | null; why: RingWhy | null; ownerId: string | null };
  list: string[];
  damaged: boolean;
  members: Map<string, Member>;
}

async function readPlan(optionId: string, language: MenuLang, now: Date, deps: RingDeps): Promise<Plan> {
  const [sources, people] = await Promise.all([deps.sources(), deps.people()]);
  const routing = parseRouting(sources.routing);
  const boardIds = new Set(people.map((p) => p.id));
  const line = lineSettings(sources, optionId, language);
  const hoep = deps.hoep();
  const backups = readBackups(sources.backups, optionId, language);
  const names = new Map(people.map((p) => [p.id, p.name]));
  const none = { candidate: null, ownerId: null };
  const blocked: RingWhy | null = !line.hoursReadable ? "hours_unreadable" : !isOpenAt(line.hours, now) ? "closed" : null;
  if (blocked) return { routing, hoep, names, blocked, duty: { ...none, why: blocked }, list: backups.ids, damaged: backups.damaged, members: new Map() };

  const to = lineDestination(line, routing, boardIds, now, hoep);
  const ownerId = to.ring ? to.ownerId : null;
  const members = await deps.members([...(ownerId ? [ownerId] : []), ...backups.ids], routing, boardIds);
  let duty: Plan["duty"];
  if (!to.ring) duty = { ...none, why: to.reason };
  else {
    const facts = members.get(to.ownerId)?.facts;
    if (facts && canRing(facts, language, now)) {
      const number = routing.numbers.find((n) => n.number === to.number);
      duty = { candidate: { numberId: number?.id ?? "", number: to.number, ownerId: to.ownerId, tier: 1 }, why: null, ownerId };
    } else duty = { candidate: null, why: facts ? ringGaps(facts, now)[0] ?? "language" : "not_board", ownerId };
  }
  return { routing, hoep, names, blocked: null, duty, list: backups.ids, damaged: backups.damaged, members };
}

/** One listed person, as a backup for a caller of this language, now. */
function backupOf(plan: Plan, id: string, language: MenuLang, now: Date): { candidate: Candidate | null; why: RingWhy | null } {
  if (id === plan.duty.ownerId) return { candidate: null, why: "is_duty" };
  const m = plan.members.get(id);
  if (!m) return { candidate: null, why: "not_board" };
  if (!canRing(m.facts, language, now)) return { candidate: null, why: ringGaps(m.facts, now)[0] ?? "language" };
  const number = ringNumber(plan.routing, id, m.ringNumberId, plan.hoep);
  return number ? { candidate: { numberId: number.id, number: number.number, ownerId: id, tier: 2 }, why: null } : { candidate: null, why: "no_number" };
}

// ── what the preflight panel shows ───────────────────────────────────────────────────────────────────────────────
export interface LineInspection {
  /** The line's own hours close it. */
  blocked: RingWhy | null;
  duty: { would: boolean; why: RingWhy | null };
  backups: { id: string; name: string; would: boolean; why: RingWhy | null }[];
  /** The stored list can't be read: no backups. */
  damaged: boolean;
}

export async function inspectLine(optionId: string, language: MenuLang, now: Date, deps: RingDeps = ringDeps()): Promise<LineInspection> {
  const plan = await readPlan(optionId, language, now, deps);
  return {
    blocked: plan.blocked,
    duty: { would: !!plan.duty.candidate, why: plan.duty.why },
    backups: plan.blocked ? plan.list.map((id) => ({ id, name: plan.names.get(id) ?? "—", would: false, why: plan.blocked })) : plan.list.map((id) => {
      const b = backupOf(plan, id, language, now);
      return { id, name: plan.names.get(id) ?? "—", would: !!b.candidate, why: b.why };
    }),
    damaged: plan.damaged,
  };
}

/** Who would be rung, in order, as of now and with the rotation at its start. The panel and the tests use it. */
export async function resolveTarget(optionId: string, language: MenuLang, now: Date, deps: RingDeps = ringDeps()): Promise<Resolved> {
  const plan = await readPlan(optionId, language, now, deps);
  if (plan.blocked) return { candidates: [], why: plan.blocked };
  const candidates: Candidate[] = [];
  if (plan.duty.candidate) candidates.push(plan.duty.candidate);
  for (const id of rotated(plan.list, 0)) {
    const b = backupOf(plan, id, language, now);
    if (b.candidate && candidates.filter((c) => c.tier === 2).length < BACKUP.rung) candidates.push(b.candidate);
  }
  return candidates.length ? { candidates, why: null } : { candidates: [], why: plan.duty.why ?? "language" };
}

// ── what a call does ─────────────────────────────────────────────────────────────────────────────────────────────
/** A leg to dial. `next`, `start` and `stamp` go into the state the next result carries. */
export interface Leg { candidate: Candidate; tier: 1 | 2; next: number; start: number; stamp: string }
export interface LegAt { tier: 1 | 2; next: number; start: number; stamp: string }

const errorName = (e: unknown) => (e instanceof Error ? e.name : "unknown");

/** The first eligible backup from order position `from`, or null. */
function scan(plan: Plan, language: MenuLang, now: Date, start: number, from: number): Leg | null {
  const order = rotated(plan.list, start);
  for (let k = from; k < order.length; k++) {
    const { candidate } = backupOf(plan, order[k], language, now);
    if (candidate) return { candidate, tier: 2, next: k + 1, start, stamp: listStamp(plan.list) };
  }
  return null;
}

/** Tier 2 begins. The rotation moves only when somebody can actually be rung. A counter that can't be read starts at 0. */
async function enterTier2(plan: Plan, optionId: string, language: MenuLang, now: Date, deps: RingDeps): Promise<Leg | null> {
  if (!scan(plan, language, now, 0, 0)) return null;
  let start = 0;
  try {
    start = (await deps.advance(optionId, language)) % plan.list.length;
  } catch (e) {
    console.error("[phone] backup rotation could not be read: starting at the top of the list", { error: errorName(e) });
  }
  return scan(plan, language, now, start, 0);
}

/** The first leg of a call: the person on duty, else (an ineligible duty person) straight to the backups. */
export async function openRing(optionId: string, language: MenuLang, now: Date, deps: RingDeps = ringDeps()): Promise<{ leg: Leg | null; why: RingWhy | null }> {
  const plan = await readPlan(optionId, language, now, deps);
  if (plan.blocked) return { leg: null, why: plan.blocked };
  if (plan.duty.candidate) return { leg: { candidate: plan.duty.candidate, tier: 1, next: 0, start: 0, stamp: listStamp(plan.list) }, why: null };
  const leg = await enterTier2(plan, optionId, language, now, deps);
  return leg ? { leg, why: null } : { leg: null, why: plan.duty.why };
}

/**
 * The leg after one that was not taken. `at` is the state the last leg carried. Null: nobody more to try, the line closed
 * meanwhile, or the stored list was changed during the call (its stamp differs): voicemail.
 */
export async function nextLeg(optionId: string, language: MenuLang, now: Date, at: LegAt, deps: RingDeps = ringDeps()): Promise<Leg | null> {
  const plan = await readPlan(optionId, language, now, deps);
  if (plan.blocked) return null;
  if (at.tier === 1) return enterTier2(plan, optionId, language, now, deps);
  if (listStamp(plan.list) !== at.stamp) return null;
  return scan(plan, language, now, at.start, at.next);
}
