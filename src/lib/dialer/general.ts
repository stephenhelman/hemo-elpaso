/**
 * General calls: the President or Vice President calls a household's primary contact about anything else, from the
 * household record. This is what that page needs; the call itself is started and checked like every other one
 * (./service.ts, ./webhooks.ts). Nothing here returns a phone number or anything about health.
 */
import { prisma } from "@/lib/db";
import { phoneDialerOn } from "@/lib/phone/system";
import { hasCurrentPledge, isOfficer, type DialerActor } from "./actor";
import { canDialFor, isDialStatus, isGeneralReason, isOutcomeFor, type DialOutcome, type DialStatus, type GeneralReason } from "./rules";
import { resolveTarget, type TargetError } from "./target";

export type GeneralCallState =
  | { state: "hidden" | "no_pledge" }
  | { state: "blocked"; error: TargetError }
  | { state: "ready"; name: string };

/** In this order: permission and the switch (nothing is shown), the pledge, then whether this family may be called. */
export async function generalCallState(actor: DialerActor, householdId: string, deps: { switchOn?: () => Promise<boolean> } = {}): Promise<GeneralCallState> {
  if (!canDialFor(actor.can, isOfficer(actor), "general") || !(await (deps.switchOn ?? phoneDialerOn)())) return { state: "hidden" };
  if (!(await hasCurrentPledge(actor.id))) return { state: "no_pledge" };
  const target = await resolveTarget(householdId);
  return target.ok ? { state: "ready", name: target.name } : { state: "blocked", error: target.error };
}

export interface GeneralCallEntry {
  at: string;
  /** The board member who called. */
  by: string | null;
  reason: GeneralReason | null;
  outcome: DialOutcome | null;
  dialStatus: DialStatus | null;
  durationSeconds: number | null;
}

const LIMIT = 100;

/** Calls that reached the provider, newest first. */
export async function generalCallHistory(householdId: string): Promise<GeneralCallEntry[]> {
  const calls = await prisma.phoneCall.findMany({
    where: { householdId, purpose: "general", callSid: { not: null } }, orderBy: { createdAt: "desc" }, take: LIMIT,
    select: { createdAt: true, userId: true, reason: true, outcome: true, dialStatus: true, durationSeconds: true },
  });
  const ids = Array.from(new Set(calls.map((c) => c.userId).filter((v): v is string => !!v)));
  const people = ids.length ? await prisma.patient.findMany({ where: { id: { in: ids } }, select: { id: true, contactProfile: { select: { firstName: true, lastName: true } } } }) : [];
  const names = new Map(people.map((p) => [p.id, `${p.contactProfile?.firstName ?? ""} ${p.contactProfile?.lastName ?? ""}`.trim()]));
  return calls.map((c) => ({
    at: c.createdAt.toISOString(), by: (c.userId && names.get(c.userId)) || null,
    reason: isGeneralReason(c.reason) ? c.reason : null, outcome: isOutcomeFor("general", c.outcome) ? c.outcome : null,
    dialStatus: isDialStatus(c.dialStatus) ? c.dialStatus : null, durationSeconds: c.durationSeconds,
  }));
}
