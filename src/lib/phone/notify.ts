/** Tell all four officer addresses about phone line changes. Board members' names and MASKED numbers only. */
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
import { prisma } from "@/lib/db";
import { maskNumber } from "@/lib/twilio/mode";
import { OPTIONS } from "./definitions";
import type { Notice } from "./change";
import type { BoardPerson } from "./store";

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
  return { en: `${actorName} removed the duty number ${target}.${cleared("en")}`, es: `${actorName} eliminó el número de guardia ${target}.${cleared("es")}` };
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
      subjectEn: "Phone settings cleared", subjectEs: "Configuración telefónica borrada",
      linesEn: [`The HOEP email on the record of ${name} changed, so their phone line eligibility was cleared. Their numbers must be verified again, and they must sign the pledge and set their availability again.`],
      linesEs: [`Cambió el correo de HOEP en el registro de ${name}, así que se borró su habilitación para la línea telefónica. Sus números deben verificarse de nuevo, y debe volver a firmar el compromiso y configurar su disponibilidad.`],
    });
  } catch {
    return false;
  }
}
