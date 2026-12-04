import { NextRequest, NextResponse } from "next/server";
import { AuditAction } from "@prisma/client";
import { requirePermission } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { validatePatientInput } from "@/lib/patients/create";
import { PATIENT_ONLY } from "@/lib/patients/query";
import { recomputeHousehold } from "@/lib/households/sync";
import { auditPatient } from "@/lib/patients/audit";
import { setFlyerDelivery } from "@/lib/flyers/delivery";
import { defaultFlyerDelivery } from "@/lib/flyers";
import { addressColumns } from "@/lib/address/validate";
import { lapseSmsConsent } from "@/lib/consent/sms-lapse";
import { releaseCallbacksOf } from "@/lib/phone/callback-release";
import { announceCleared, lockPerson, markPledgesLeft, onOrgEmailChange } from "@/lib/phone/members";
import { roleAddressOnBoardRecord } from "@/lib/identity/admin";
import { removeNumbersOf } from "@/lib/phone/store";
import { notifyNumbersRemoved } from "@/lib/phone/notify";
import { actorFor } from "@/lib/email-routing/actor";

type Ctx = { params: { id: string } };

const load = (id: string) =>
  prisma.patient.findFirst({
    where: { id, ...PATIENT_ONLY },
    include: { contactProfile: true },
  });

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { admin, error } = await requirePermission("canManageUsers");
  if (error) return error;

  const existing = await load(params.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const v = validatePatientInput(body, { requireConsent: false });
  if (!v.ok) {
    return NextResponse.json({ error: "invalid", field: v.field }, { status: 400 });
  }
  const n = v.value;
  if (await roleAddressOnBoardRecord(existing, n.email)) {
    return NextResponse.json({ error: "role_address", field: "email" }, { status: 400 });
  }
  const canPHI = admin!.can("canViewPHI");

  const changed: string[] = [];
  const cp = existing.contactProfile;
  if (cp?.firstName !== n.firstName || cp?.lastName !== n.lastName) changed.push("name");
  if (existing.email !== n.email) changed.push("email");
  if ((cp?.phone ?? null) !== n.phone) changed.push("phone");
  const nextAddr = addressColumns(n.address);
  if ((["addressLine1", "addressLine2", "city", "state", "zipCode"] as const).some((k) => (cp?.[k] ?? null) !== nextAddr[k])) changed.push("address");
  if (existing.preferredLanguage !== n.language) changed.push("language");
  // familySize is derived (1 + household members); diagnoses edited here are the PRIMARY's own.
  const sameDx =
    existing.primaryDiagnoses.length === n.diagnoses.length &&
    existing.primaryDiagnoses.every((d) => n.diagnoses.includes(d));
  const updateDx = canPHI && !sameDx;
  if (updateDx) changed.push("diagnoses"); // field name only; never the values

  // Consent is NOT changed here. The consent panel (POST /api/admin/patients/:id/consents) is the only board path:
  // it requires a reason and never lets the board turn a consent on without the family having asked.

  const phoneCleared = await prisma.$transaction(async (tx) => {
    await tx.patient.update({
      where: { id: existing.id },
      data: {
        email: n.email,
        preferredLanguage: n.language,
        ...((cp?.phone ?? null) !== n.phone ? { phoneCanText: null } : {}), // a different number: the old "can it get texts" answer no longer applies
        ...(updateDx ? { primaryDiagnoses: n.diagnoses } : {}),
      },
    });
    if (updateDx) await recomputeHousehold(tx, existing.id);
    await tx.contactProfile.upsert({
      where: { patientId: existing.id },
      update: { firstName: n.firstName, lastName: n.lastName, phone: n.phone, ...nextAddr },
      create: { patientId: existing.id, firstName: n.firstName, lastName: n.lastName, phone: n.phone, ...nextAddr },
    });
    if ((cp?.phone ?? null) !== n.phone) await lapseSmsConsent(tx, { patientId: existing.id }, n.phone, admin!.id);
    // a board member's own household record: a changed org email clears their phone line eligibility
    return onOrgEmailChange(tx, { patientId: existing.id, before: existing.email, after: n.email, actor: { type: "board", id: admin!.id } });
  });
  if (phoneCleared) await announceCleared(existing.id);

  // Flyer delivery: an explicit choice, or (when the email was removed) the default for what the household still has.
  // Through the shared setter so every change is logged (household id + field name only).
  const nextDelivery = n.flyerDelivery ?? (existing.flyerDelivery === "email" && !n.email ? defaultFlyerDelivery({ email: n.email, address: cp ? { ...cp, ...nextAddr } : { addressLine1: nextAddr.addressLine1, city: nextAddr.city, state: nextAddr.state, zipCode: nextAddr.zipCode } }) : null);
  if (nextDelivery) await setFlyerDelivery(existing.id, nextDelivery, { type: "board", patientId: admin!.id });

  await auditPatient(
    admin!.id,
    AuditAction.USER_UPDATED,
    existing.id,
    `Patient updated; fields: ${changed.join(", ") || "none"}`,
  );
  return NextResponse.json({ ok: true });
}

/** Deletion request: hard delete; RSVPs, check-ins and consents cascade. Signed confidentiality pledges are kept (7 years, lib/retention.ts). */
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { admin, error } = await requirePermission("canManageUsers");
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  if (body.confirm !== "DELETE") {
    return NextResponse.json({ error: "Type DELETE to confirm" }, { status: 400 });
  }
  const existing = await load(params.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [rsvps, checkIns, consents] = await Promise.all([
    prisma.rsvp.count({ where: { patientId: existing.id } }),
    prisma.checkIn.count({ where: { patientId: existing.id } }),
    prisma.consentRecord.count({ where: { patientId: existing.id } }),
  ]);

  // Duplicates flagged against this row lose the pointer (FK SET NULL).
  const actor = await actorFor(admin!);
  const numbers = await prisma.$transaction(async (tx) => {
    await lockPerson(tx, existing.id);
    await markPledgesLeft(tx, existing.id);
    await releaseCallbacksOf(tx, existing.id, "record_deleted");
    const removed = await removeNumbersOf(tx, existing.id, admin!.id, "record_deleted"); // while the name can still be read
    await tx.patient.delete({ where: { id: existing.id } }); // pledges stay (SET NULL)
    return removed;
  });
  await notifyNumbersRemoved(numbers, actor.name);

  await auditPatient(
    admin!.id,
    AuditAction.USER_DELETED,
    existing.id,
    `Patient hard-deleted on request (cascaded ${rsvps} RSVPs, ${checkIns} check-ins, ${consents} consent records)`,
  );
  return NextResponse.json({ ok: true });
}
