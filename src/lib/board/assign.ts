import { emailDomain, mailbox, siteUrl } from "@/lib/site";
import { AuditAction, BoardRoleType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email-service";
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
import { audit } from "@/lib/audit";
import { inBackground } from "@/lib/background";
import { isRoleAddress, titleLocal } from "@/lib/identity/role-addresses";
import { markPledgesReturned } from "@/lib/phone/members";
import { resolveBoardLocale } from "./language";
import { hasHiddenChars } from "@/lib/email/hidden-chars";
import { TERMS } from "@/translation/terms";

/** The settings-only account: Patient.role "admin", or the organizational admin mailbox (admin@<mail domain>). */
export function isAdminAccount(p: { role: string; email: string | null } | null): boolean {
  if (!p) return false;
  return p.role === "admin" || (p.email ?? "").trim().toLowerCase() === mailbox("admin").toLowerCase();
}

const ROLE_TITLE: Record<BoardRoleType, { en: string; es: string }> = {
  PRESIDENT:               { en: "President",              es: "Presidente/a" },
  VICE_PRESIDENT:          { en: "Vice President",         es: "Vicepresidente/a" },
  TREASURER:               { en: "Treasurer",              es: "Tesorero/a" },
  SECRETARY:               { en: "Secretary",              es: "Secretario/a" },
  EVENTS_COORDINATOR:      { en: "Events Coordinator",     es: "Coordinador/a de eventos" },
  SPONSOR_LIAISON:         { en: "Sponsor Liaison",        es: "Enlace de patrocinadores" },
  COMMUNICATIONS_LEAD:     { en: "Communications Lead",    es: "Líder de comunicaciones" },
  YOUTH_COORDINATOR:       { en: "Youth Coordinator",      es: "Coordinador/a de jóvenes" },
  VOLUNTEER_COORDINATOR:   { en: "Volunteer Coordinator",  es: "Coordinador/a de voluntarios" },
  FUNDRAISING_COORDINATOR: { en: "Fundraising Coordinator",es: "Coordinador/a de recaudación" },
  BOARD_MEMBER_AT_LARGE:   { en: "Board Member At Large",  es: "Miembro de la junta en general" },
};


export type AssignResult =
  | { ok: true; boardRole: any }
  | { ok: false; status: number; error: string };

/**
 * Create (or reactivate) a BoardRole for a patient, write the audit log and send
 * the onboarding email. Caller is responsible for authorization.
 */
export async function assignBoardRole(params: {
  patientId: string;
  role: BoardRoleType;
  fromEmail?: string | null;
  admin: { id: string; email: string };
}): Promise<AssignResult> {
  const { patientId, role, fromEmail, admin } = params;
  if (hasHiddenChars(fromEmail)) return { ok: false, status: 400, error: "email_hidden_chars" };

  // The settings-only admin account (and the org admin mailbox) can never hold a board role (separation of duties).
  const target = await prisma.patient.findUnique({ where: { id: patientId }, select: { role: true, email: true } });
  if (isAdminAccount(target)) {
    return { ok: false, status: 409, error: "admin_cannot_hold_board_role" };
  }
  // A record on a role address gets no new role until its email is the person's own.
  if (isRoleAddress(target?.email, emailDomain())) {
    return { ok: false, status: 409, error: "role_address" };
  }

  // Check if this patient already has this role (active)
  const existing = await prisma.boardRole.findFirst({
    where: { patientId, role, active: true },
  });

  if (existing) {
    return {
      ok: false,
      status: 409,
      error: "This patient already holds this role",
    };
  }

  // Board access is driven by Patient.role: make sure it is "board" (admins keep "admin").
  await prisma.patient.updateMany({
    where: { id: patientId, role: { notIn: ["admin", "board"] } },
    data: { role: "board" },
  });

  // If a previous inactive record exists for this combo, reactivate it
  const inactive = await prisma.boardRole.findFirst({
    where: { patientId, role, active: false },
  });

  const boardRole = inactive
    ? await prisma.boardRole.update({
        where: { id: inactive.id },
        data: {
          active: true,
          fromEmail: fromEmail || null,
          assignedBy: admin.email,
          assignedAt: new Date(),
        },
        include: { patient: { include: { contactProfile: true } } },
      })
    : await prisma.boardRole.create({
        data: {
          patientId,
          role,
          fromEmail: fromEmail || null,
          assignedBy: admin.email,
        },
        include: { patient: { include: { contactProfile: true } } },
      });

  await markPledgesReturned(prisma, patientId);

  await prisma.auditLog.create({
    data: {
      patientId: admin.id,
      action: AuditAction.BOARD_ROLE_ASSIGNED,
      resourceType: "BoardRole",
      resourceId: boardRole.id,
      details: `Role ${role} assigned to patient ${patientId} by ${admin.email}`,
    },
  });

  inBackground("board-role-assigned-notice", () => notifyOfficersOfAdminAction({
    subjectEn: "Board role assigned", subjectEs: `${TERMS.Role} de la junta asignado`,
    linesEn: [`${admin.email} assigned the role ${role} (record ${boardRole.id}).`],
    linesEs: [`${admin.email} asignó el ${TERMS.role} ${role} (registro ${boardRole.id}).`],
  }));

  // Part B — onboarding email, then the BoardOnboarding record and an audit entry saying what happened to the send.
  // "sent" only when the email really went out; a captured one (EMAIL_MODE) is "skipped".
  let status: "sent" | "skipped" | "failed" = "failed";
  let reason: "no_recipient" | "template_disabled" | "captured" | null = null;
  try {
    // their board language; someone who hasn't chosen one gets the language on their record
    const lang = resolveBoardLocale(boardRole.patient.boardLanguage, boardRole.patient.preferredLanguage);
    const roleTitles = ROLE_TITLE[role as BoardRoleType];
    const roleTitle = roleTitles ? roleTitles[lang] : role;
    const roleEmail = boardRole.fromEmail ?? mailbox(titleLocal(role));
    const contactProfile = boardRole.patient.contactProfile;
    const patientName = contactProfile
      ? `${contactProfile.firstName} ${contactProfile.lastName}`
      : (boardRole.patient.email ?? "");
    const dashboardUrl = `${siteUrl()}/admin/dashboard`;

    const res = await sendEmail({
      templateType: "BOARD_ROLE_ASSIGNED",
      recipient: boardRole.patient.email,
      data: { patientName, roleTitle, roleEmail, dashboardUrl, lang },
      patientId: boardRole.patientId,
      fromEmail: `HOEP <${mailbox("noreply")}>`,
    });

    if ("skipped" in res) {
      status = "skipped";
      reason = res.reason === "no-recipient" ? "no_recipient" : "template_disabled";
    } else if (res.captured) {
      status = "skipped";
      reason = "captured";
    } else {
      status = "sent";
    }
  } catch (emailError) {
    console.error("Failed to send board role onboarding email:", emailError);
    // Do not fail the API response — role assignment succeeded
  }

  try {
    const sentAt = status === "sent" ? { emailSentAt: new Date() } : {};
    await prisma.boardOnboarding.upsert({
      where: { boardRoleId: boardRole.id },
      update: sentAt,
      create: { boardRoleId: boardRole.id, ...sentAt },
    });

    await audit({
      actorType: "board",
      actorPatientId: admin.id,
      action: AuditAction.BOARD_ROLE_ONBOARDING_SENT,
      resourceType: "BoardRole",
      resourceId: boardRole.id,
      details: `Onboarding email ${status} for role ${role}`,
      changes: { patientId: boardRole.patientId, role, status, reason },
    });
  } catch (e) {
    console.error("board role onboarding record failed", { task: "board-onboarding-record", error: e instanceof Error ? e.name : "unknown" });
  }

  return { ok: true, boardRole };
}
