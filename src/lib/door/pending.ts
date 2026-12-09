/**
 * "Finish registration" for families door staff entered: the President and Vice President only (health information).
 * The queue lists every family flagged for an event, oldest first; a family is looked up by its ticket code.
 * Whose answers may be recorded: the primary's, a minor's (their parent answers), and an adult who confirmed. An adult
 * who has not confirmed has no health answer here (their own link or call, within 30 days). Unfinished families stay.
 * PHI: diagnoses are never in an audit row, a log or an error.
 */
import { AuditAction } from "@prisma/client";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { sanitizeDiagnoses } from "@/lib/patients/diagnoses";
import { recomputeHousehold } from "@/lib/households/sync";
import { isAdultGroup } from "@/lib/households/constants";
import { PATIENT_ONLY } from "@/lib/patients/query";
import { cleanText } from "@/lib/patients/normalize";
import type { DoorUser } from "./access";
import type { Answer } from "./api";
import { normalizeTicketCode } from "./rules";

export const mayFinishRegistrations = (u: Pick<DoorUser, "can">) => u.can("canViewPHI") && u.can("canManageUsers");
const forbidden: Answer = { status: 403, body: { error: "forbidden" } };
const notFound: Answer = { status: 404, body: { error: "not_found" } };

const fullName = (cp: { firstName: string | null; lastName: string | null } | null | undefined) => `${cp?.firstName ?? ""} ${cp?.lastName ?? ""}`.trim();

export interface PendingRow { id: string; code: string | null; family: string; registeredBy: string; arrived: string; finished: boolean }
export interface PendingEvent { id: string; titleEn: string; titleEs: string; waiting: number }

/** The events that have flagged families (newest first) and one event's rows (oldest arrival first). */
export async function pendingQueue(u: DoorUser, eventId?: string | null): Promise<{ events: PendingEvent[]; eventId: string | null; rows: PendingRow[] } | null> {
  if (!mayFinishRegistrations(u)) return null;
  const flagged = await prisma.patient.findMany({
    where: { AND: [PATIENT_ONLY, { healthPendingAt: { not: null }, registeredAtEventId: { not: null } }] },
    select: { registeredAtEventId: true, healthFinishedAt: true, registeredAtEvent: { select: { id: true, titleEn: true, titleEs: true, eventDate: true } } },
  });
  const events = new Map<string, PendingEvent & { at: number }>();
  for (const f of flagged) {
    const e = f.registeredAtEvent!;
    const row = events.get(e.id) ?? { id: e.id, titleEn: e.titleEn, titleEs: e.titleEs, waiting: 0, at: e.eventDate.getTime() };
    if (!f.healthFinishedAt) row.waiting++;
    events.set(e.id, row);
  }
  const list = Array.from(events.values()).sort((a, b) => b.at - a.at);
  const chosen = list.find((e) => e.id === eventId)?.id ?? list[0]?.id ?? null;
  const rows = chosen
    ? await prisma.patient.findMany({
        where: { AND: [PATIENT_ONLY, { registeredAtEventId: chosen, healthPendingAt: { not: null } }] },
        select: {
          id: true, doorTicketCode: true, healthPendingAt: true, healthFinishedAt: true,
          contactProfile: { select: { firstName: true, lastName: true } },
          registeredBy: { select: { contactProfile: { select: { firstName: true, lastName: true } } } },
        },
        orderBy: { healthPendingAt: "asc" },
      })
    : [];
  return {
    events: list.map(({ id, titleEn, titleEs, waiting }) => ({ id, titleEn, titleEs, waiting })),
    eventId: chosen,
    rows: rows.map((r) => ({
      id: r.id, code: r.doorTicketCode, family: fullName(r.contactProfile) || "—", registeredBy: fullName(r.registeredBy?.contactProfile) || "—",
      arrived: r.healthPendingAt!.toISOString(), finished: !!r.healthFinishedAt,
    })),
  };
}

/** The household a ticket code belongs to, at that event. */
export async function findByCode(u: DoorUser, eventId: unknown, code: unknown): Promise<Answer> {
  if (!mayFinishRegistrations(u)) return forbidden;
  const normal = normalizeTicketCode(code);
  const event = cleanText(eventId, 64);
  if (!normal || !event) return notFound;
  const p = await prisma.patient.findFirst({ where: { AND: [PATIENT_ONLY, { registeredAtEventId: event, doorTicketCode: normal }] }, select: { id: true } });
  return p ? { status: 200, body: { id: p.id } } : notFound;
}

const HEALTH = {
  id: true, primaryDiagnoses: true, healthPendingAt: true, healthFinishedAt: true, doorTicketCode: true, preferredLanguage: true, registeredAtEventId: true,
  contactProfile: { select: { firstName: true, lastName: true } },
  householdMembers: {
    where: { status: { notIn: ["declined", "expired"] } },
    select: { id: true, firstName: true, relationship: true, ageGroup: true, status: true, statedDiagnoses: true },
    orderBy: { createdAt: "asc" as const },
  },
} satisfies import("@prisma/client").Prisma.PatientSelect;

const flagged = (id: unknown) =>
  prisma.patient.findFirst({ where: { AND: [PATIENT_ONLY, { id: cleanText(id, 64), healthPendingAt: { not: null } }] }, select: HEALTH });

/** An adult answers only for themselves, once confirmed; a child's answer is the parent's. */
export const mayAnswer = (m: { ageGroup: string; status: string }) => !isAdultGroup(m.ageGroup) || m.status === "confirmed";

/** One family's health section. Opening it is audited. */
export async function healthSection(u: DoorUser, householdId: unknown) {
  if (!mayFinishRegistrations(u)) return null;
  const p = await flagged(householdId);
  if (!p) return null;
  await audit({
    actorType: "board", actorPatientId: u.id, action: AuditAction.DOOR_HEALTH_VIEWED, resourceType: "Patient", resourceId: p.id,
    details: "Door registration health section opened", changes: { householdId: p.id },
  });
  return {
    id: p.id, name: fullName(p.contactProfile), code: p.doorTicketCode, language: p.preferredLanguage, finished: !!p.healthFinishedAt,
    eventId: p.registeredAtEventId, diagnoses: p.primaryDiagnoses,
    members: p.householdMembers.map((m) => ({ id: m.id, name: m.firstName ?? "—", relationship: m.relationship, ageGroup: m.ageGroup, mayAnswer: mayAnswer(m), diagnoses: m.statedDiagnoses })),
  };
}

/** Save the answers (empty is an answer: nothing to report) and mark the family finished. */
export async function finishHealth(u: DoorUser, householdId: unknown, body: Record<string, unknown>): Promise<Answer> {
  if (!mayFinishRegistrations(u)) return forbidden;
  const p = await flagged(householdId);
  if (!p) return notFound;
  const given = (body.members ?? {}) as Record<string, unknown>;
  for (const id of Object.keys(given)) {
    const m = p.householdMembers.find((x) => x.id === id);
    if (!m) return { status: 400, body: { error: "unknown_member" } };
    if (!mayAnswer(m) && sanitizeDiagnoses(given[id]).length) return { status: 400, body: { error: "absent_adult" } };
  }
  await prisma.$transaction(async (tx) => {
    await tx.patient.update({
      where: { id: p.id },
      data: { primaryDiagnoses: sanitizeDiagnoses(body.diagnoses), healthFinishedAt: new Date(), healthFinishedByPatientId: u.id },
    });
    for (const m of p.householdMembers) {
      if (m.id in given && mayAnswer(m)) await tx.householdMember.update({ where: { id: m.id }, data: { statedDiagnoses: sanitizeDiagnoses(given[m.id]) } });
    }
    await recomputeHousehold(tx, p.id);
    await audit({
      actorType: "board", actorPatientId: u.id, action: AuditAction.DOOR_HEALTH_FINISHED, resourceType: "Patient", resourceId: p.id,
      details: "Door registration finished", changes: { householdId: p.id, eventId: p.registeredAtEventId },
    }, tx);
  });
  return { status: 200, body: { ok: true } };
}
