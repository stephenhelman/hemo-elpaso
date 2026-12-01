/** Tell all four officer addresses about phone line changes. Board members' names and MASKED numbers only. */
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
import { prisma } from "@/lib/db";
import { maskNumber } from "@/lib/twilio/mode";
import { OPTIONS } from "./definitions";
import type { LeftReason, Notice } from "./change";
import type { BoardPerson, NumbersRemoved } from "./store";
import { TERMS } from "@/translation/terms";

const WHY: Record<LeftReason, { en: string; es: string }> = {
  left_board: { en: " Their last board role was removed.", es: ` Se retiró su último ${TERMS.role} en la junta.` },
  record_deleted: { en: " Their record was deleted.", es: " Se eliminó su registro." },
};
const TO_VOICEMAIL = { en: " While the phone line is on, those calls go to voicemail.", es: " Mientras la línea telefónica esté activada, esas llamadas pasan a mensaje de voz." };

export function noticeLines(notice: Notice, actorName: string, people: BoardPerson[]) {
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? "a former board member";
  const who = (x: { ownerId: string; number: string } | null, nobody: string) => (x ? `${name(x.ownerId)} ${maskNumber(x.number)}` : nobody);
  if (notice.kind === "duty") {
    const o = OPTIONS[notice.option].label;
    return {
      en: `${actorName} changed who answers “${o.en}”: from ${who(notice.from, "nobody")} to ${who(notice.to, "nobody")}.`,
      es: `${actorName} cambió quién atiende “${o.es}”: de ${who(notice.from, "nadie")} a ${who(notice.to, "nadie")}.`,
    };
  }
  if (notice.kind === "hours") {
    const o = OPTIONS[notice.option].label;
    return { en: `${actorName} changed the answering hours of “${o.en}”.`, es: `${actorName} cambió el horario de atención de “${o.es}”.` };
  }
  const target = who(notice, "");
  const cleared = (lang: "en" | "es") => (notice.cleared?.length ? ` ${lang === "en" ? "Now unassigned" : "Ahora sin asignar"}: ${notice.cleared.map((k) => OPTIONS[k].label[lang]).join(", ")}.` : "");
  if (notice.kind === "added") return { en: `${actorName} added the duty number ${target}. It can't be rung until it is verified.`, es: `${actorName} agregó el número de guardia ${target}. No puede recibir llamadas hasta que se verifique.` };
  if (notice.kind === "verified") return { en: `The duty number ${target} was verified by phone.`, es: `El número de guardia ${target} se verificó por teléfono.` };
  const why = notice.why ? WHY[notice.why] : null;
  const voicemail = why && notice.cleared?.length ? TO_VOICEMAIL : null;
  return {
    en: `${actorName} removed the duty number ${target}.${why?.en ?? ""}${cleared("en")}${voicemail?.en ?? ""}`,
    es: `${actorName} quitó el número de guardia ${target}.${why?.es ?? ""}${cleared("es")}${voicemail?.es ?? ""}`,
  };
}

/** One notice per number, as for a manual removal. Never throws. True = all were accepted, or there were none. */
export async function notifyNumbersRemoved(removed: NumbersRemoved, actorName: string): Promise<boolean> {
  let sent = true;
  for (const notice of removed.notices) sent = (await notifyRoutingChange(notice, actorName, removed.people)) && sent;
  return sent;
}

export function notifyRoutingChange(notice: Notice, actorName: string, people: BoardPerson[]): Promise<boolean> {
  const line = noticeLines(notice, actorName, people);
  return notifyOfficersOfAdminAction({
    subjectEn: notice.kind === "duty" ? "Phone duty changed" : "Phone settings changed",
    subjectEs: notice.kind === "duty" ? "Cambió la guardia telefónica" : "Cambió la configuración del teléfono",
    linesEn: [line.en],
    linesEs: [line.es],
  });
}

const nameOf = async (patientId: string): Promise<string> => {
  const p = await prisma.patient.findUnique({ where: { id: patientId }, select: { contactProfile: { select: { firstName: true, lastName: true } } } });
  return `${p?.contactProfile?.firstName ?? ""} ${p?.contactProfile?.lastName ?? ""}`.trim() || "a board member";
};

export async function notifyPledgeSigned(patientId: string, version: string): Promise<boolean> {
  try {
    const name = await nameOf(patientId);
    return await notifyOfficersOfAdminAction({
      subjectEn: "Confidentiality pledge signed", subjectEs: "Compromiso de confidencialidad firmado",
      linesEn: [`${name} signed the phone line confidentiality pledge (version ${version}).`],
      linesEs: [`${name} firmó el compromiso de confidencialidad de la línea telefónica (versión ${version}).`],
    });
  } catch {
    return false;
  }
}

export async function notifyEligibilityCleared(patientId: string): Promise<boolean> {
  try {
    const name = await nameOf(patientId);
    return await notifyOfficersOfAdminAction({
      subjectEn: "Phone settings cleared", subjectEs: "Configuración telefónica eliminada",
      linesEn: [`The HOEP email on the record of ${name} changed, so their phone line eligibility was cleared. Their numbers must be verified again, and they must sign the pledge and set their availability again.`],
      linesEs: [`Cambió el correo de HOEP en el registro de ${name}, así que se eliminó su habilitación para la línea telefónica. Sus números deben verificarse de nuevo, y debe volver a firmar el compromiso y configurar su disponibilidad.`],
    });
  } catch {
    return false;
  }
}
