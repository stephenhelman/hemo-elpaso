/**
 * A household's review record over time: status changes (from the audit log) and the calls made to it from the review
 * queue (phone_calls, purpose "verification"). Reviewers see this, so it holds names of board members and household
 * adults, codes and times: no contact details and no health information.
 */
import { AuditAction } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isDialStatus, isOutcomeFor, type DialOutcome, type DialStatus } from "@/lib/dialer/rules";

export type ReviewHistoryEntry =
  | {
      kind: "status"; at: string; by: string | null; status: string; reason: string | null;
      /** Set on the first entry of a household registered at an event. */
      inPerson?: { eventEn: string | null; eventEs: string | null };
    }
  | {
      kind: "call"; at: string; by: string | null; outcome: DialOutcome | null; dialStatus: DialStatus | null; durationSeconds: number | null;
      /** Set when an adult member was called rather than the primary. */
      member: string | null;
    };

const LIMIT = 100;
const nameOf = (p: { firstName: string | null; lastName: string | null } | null | undefined) => `${p?.firstName ?? ""} ${p?.lastName ?? ""}`.trim() || null;

/** Newest first. */
export async function loadReviewHistory(householdId: string): Promise<ReviewHistoryEntry[]> {
  const [changes, calls] = await Promise.all([
    prisma.auditLog.findMany({
      where: { action: AuditAction.REVIEW_STATUS_CHANGED, resourceId: householdId }, orderBy: { createdAt: "desc" }, take: LIMIT,
      select: { createdAt: true, patientId: true, changes: true },
    }),
    // calls that reached the provider; the others never happened
    prisma.phoneCall.findMany({
      where: { householdId, purpose: "verification", callSid: { not: null } }, orderBy: { createdAt: "desc" }, take: LIMIT,
      select: { createdAt: true, userId: true, outcome: true, dialStatus: true, durationSeconds: true, member: { select: { firstName: true, lastName: true } } },
    }),
  ]);
  const ids = Array.from(new Set([...changes.map((c) => c.patientId), ...calls.map((c) => c.userId)].filter((v): v is string => !!v)));
  const people = ids.length ? await prisma.patient.findMany({ where: { id: { in: ids } }, select: { id: true, contactProfile: { select: { firstName: true, lastName: true } } } }) : [];
  const names = new Map(people.map((p) => [p.id, nameOf(p.contactProfile)]));
  const by = (v: string | null) => (v ? names.get(v) ?? null : null);

  const eventIdOf = (c: (typeof changes)[number]) => {
    const d = (c.changes ?? {}) as { via?: unknown; eventId?: unknown };
    return d.via === "in_person" ? String(d.eventId ?? "") : null;
  };
  const eventIds = changes.map(eventIdOf).filter((v): v is string => !!v);
  const events = new Map((eventIds.length ? await prisma.event.findMany({ where: { id: { in: eventIds } }, select: { id: true, titleEn: true, titleEs: true } }) : []).map((e) => [e.id, e]));

  const entries: ReviewHistoryEntry[] = [
    ...changes.map((c) => {
      const d = (c.changes ?? {}) as { status?: unknown; reasonCode?: unknown };
      const eventId = eventIdOf(c);
      return {
        kind: "status" as const, at: c.createdAt.toISOString(), by: by(c.patientId), status: String(d.status ?? ""), reason: typeof d.reasonCode === "string" ? d.reasonCode : null,
        ...(eventId !== null ? { inPerson: { eventEn: events.get(eventId)?.titleEn ?? null, eventEs: events.get(eventId)?.titleEs ?? null } } : {}),
      };
    }),
    ...calls.map((c) => ({
      kind: "call" as const, at: c.createdAt.toISOString(), by: by(c.userId),
      outcome: isOutcomeFor("verification", c.outcome) ? c.outcome : null, dialStatus: isDialStatus(c.dialStatus) ? c.dialStatus : null,
      durationSeconds: c.durationSeconds, member: nameOf(c.member),
    })),
  ];
  return entries.sort((a, b) => b.at.localeCompare(a.at));
}
