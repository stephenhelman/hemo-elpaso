/**
 * Who a ring option rings, for a caller of one language, at this moment. Read LIVE on every call: duty, hours, the
 * person's eligibility and their own settings are not pinned to the menu version.
 *
 *   1. the line's effective duty number and hours (../menu/lines.ts): listed, verified, not HOEP's own number, its owner on
 *      the board, the line's hours readable and open
 *   2. the owner's facts (../members.ts memberFacts): board role, current pledge, a verified number
 *   3. canRing (../eligibility.ts) for the caller's language: "available for calls" on, within their own hours, and tagged
 *      with that language
 *
 * It returns CANDIDATES, in the order to ring them. Phase 4 returns at most one: the person on duty. Backups (phase
 * "backfill") add the rest here, and nothing else about the call flow changes. The preflight panel asks the same
 * function, so "would ring right now" and what a call does cannot disagree.
 *
 * Numbers are never logged. A failure to read anything THROWS: the call flow then rings the fallback number.
 */
import { hoepNumber } from "@/lib/twilio/config";
import { parseRouting } from "../definitions";
import { canRing, ringGaps, type Gap, type MemberFacts } from "../eligibility";
import { memberFacts } from "../members";
import { boardPeople, type BoardPerson } from "../store";
import type { MenuLang } from "../menu/definition";
import { lineDestination, lineSettings, type LineProblem, type LineSources } from "../menu/lines";
import { readLineSources } from "../menu/store";

export interface Candidate { numberId: string; number: string; ownerId: string }
/** Why nobody is rung. The first four of the line's own settings, the rest the owner's (./preflight.ts sorts them). */
export type RingWhy = LineProblem | "closed" | Gap | "language";
export type Resolved = { candidates: Candidate[]; why: null } | { candidates: []; why: RingWhy };

export interface RingDeps {
  sources: () => Promise<LineSources>;
  people: () => Promise<BoardPerson[]>;
  facts: (ownerId: string) => Promise<MemberFacts>;
  hoep: () => string | null;
}
export const ringDeps = (): RingDeps => ({
  sources: () => readLineSources(), people: () => boardPeople(), facts: async (id) => (await memberFacts(id)).facts, hoep: hoepNumber,
});

export async function resolveTarget(optionId: string, language: MenuLang, now: Date, deps: RingDeps = ringDeps()): Promise<Resolved> {
  const [sources, people] = await Promise.all([deps.sources(), deps.people()]);
  const routing = parseRouting(sources.routing);
  const to = lineDestination(lineSettings(sources, optionId, language), routing, new Set(people.map((p) => p.id)), now, deps.hoep());
  if (!to.ring) return { candidates: [], why: to.reason };
  const facts = await deps.facts(to.ownerId);
  if (!canRing(facts, language, now)) {
    const gap = ringGaps(facts, now)[0];
    return { candidates: [], why: gap ?? "language" };
  }
  const number = routing.numbers.find((n) => n.number === to.number);
  return { candidates: [{ numberId: number?.id ?? "", number: to.number, ownerId: to.ownerId }], why: null };
}
