import { prisma } from "@/lib/db";
import { isFeatureEnabled } from "@/lib/features";
import { eligiblePeople, householdMatchesTargeting, isTargetedEvent } from "@/lib/households/eligibility";
import { confirmRequest, type ConfirmResult } from "./requests";
import { isOpen } from "./request-rules";

/**
 * Targeted events (conditions and/or age groups): families who match attend in person; families who don't are offered
 * online attendance instead of being declined. The President or Vice President offers it from the requests page. An
 * offer confirms the request as virtual through the normal confirm path and emails the family the links.
 * Who matched is worked out here from the household; it is never stored and never put in an email, a log or the audit.
 */
export const virtualOfferReady = (
  event: { virtualEnabled: boolean; meetUrl: string | null; youtubeUrl: string | null },
  recordingsOn: boolean,
): boolean => event.virtualEnabled && recordingsOn && !!event.meetUrl && !!event.youtubeUrl;

type ConfirmFailure = Extract<ConfirmResult, { ok: false }>["code"];
export type OfferCode = ConfirmFailure | "NOT_TARGETED" | "MATCHES" | "NO_EMAIL" | "ALREADY_ATTENDING";
export type OfferResult = { requestId: string } & ({ ok: true; emailSent: boolean } | { ok: false; code: OfferCode });

/** One request at a time, so one failure never stops the rest. Every rule is checked here, whatever the page showed. */
export async function offerVirtual(params: { eventId: string; requestIds: string[]; adminId: string; /** tests only */ recordingsOn?: boolean }): Promise<OfferResult[]> {
  const recordingsOn = params.recordingsOn ?? (await isFeatureEnabled("recordings"));
  const results: OfferResult[] = [];
  for (const requestId of Array.from(new Set(params.requestIds))) {
    const refuse = (code: OfferCode) => results.push({ requestId, ok: false, code });
    const req = await prisma.rsvpRequest.findUnique({
      where: { id: requestId },
      include: { event: { include: { targeting: true } }, patient: { select: { email: true, primaryDiagnoses: true, householdMembers: true } } },
    });
    if (!req || req.eventId !== params.eventId) { refuse("NOT_FOUND"); continue; }
    if (!isOpen(req.status)) { refuse("NOT_OPEN"); continue; }
    if (!isTargetedEvent(req.event.targeting)) { refuse("NOT_TARGETED"); continue; }
    if (householdMatchesTargeting(eligiblePeople(req.patient.primaryDiagnoses, req.patient.householdMembers), req.event.targeting)) { refuse("MATCHES"); continue; }
    if (!req.patient.email) { refuse("NO_EMAIL"); continue; }
    // an RSVP the family already holds keeps its attendance type, so "join us online" would be untrue
    if (await prisma.rsvp.findFirst({ where: { eventId: req.eventId, patientId: req.patientId, cancelledAt: null }, select: { id: true } })) { refuse("ALREADY_ATTENDING"); continue; }
    try {
      const c = await confirmRequest({ requestId, type: "virtual", offer: true, adminId: params.adminId, recordingsOn });
      if (c.ok) results.push({ requestId, ok: true, emailSent: c.emailSent === true });
      else refuse(c.code);
    } catch {
      console.error("virtual offer failed"); // no ids of people, no addresses
      refuse("FAILED");
    }
  }
  return results;
}
