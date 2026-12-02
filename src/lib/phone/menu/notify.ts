/**
 * Tell all four officer addresses about changes to the new menu's duty, hours and test number. Board members' names and
 * MASKED numbers only. Saving a draft emails nobody.
 */
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
import { mailbox, siteUrl } from "@/lib/site";
import type { Hours } from "../definitions";
import type { MenuLang } from "./definition";
import type { LineSource } from "./lines";

type Pair = { en: string; es: string };
const NOT_LIVE: Pair = {
  en: "This is the new phone menu, which is not on the phone line yet.",
  es: "Es el menú telefónico nuevo, que todavía no está en la línea telefónica.",
};
const SIDE: Record<MenuLang, Pair> = { en: { en: "English", es: "inglés" }, es: { en: "Spanish", es: "español" } };
const DAYS: Record<MenuLang, string[]> = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], es: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] };

export interface LineNotice {
  actorName: string;
  /** The option's name in the menu, in both languages. */
  label: Pair;
  side: MenuLang;
}
export type Who = { name: string | null; masked: string } | null;

const who = (w: Who, lang: MenuLang) => (w ? `${w.name ?? (lang === "es" ? "una persona que ya no está en la junta" : "a former board member")} ${w.masked}` : lang === "es" ? "nadie" : "nobody");
const hoursText = (h: Hours, readable: boolean, lang: MenuLang) =>
  !readable ? (lang === "es" ? "un horario que no se puede leer" : "hours that can’t be read")
    : h ? `${h.days.map((d) => DAYS[lang][d]).join(", ")} ${h.start}–${h.end}` : lang === "es" ? "a cualquier hora" : "any time";
const inherited = (source: LineSource, lang: MenuLang) =>
  source === "inherited" ? (lang === "es" ? " (del menú actual)" : " (from today’s menu)") : "";

const send = (subject: Pair, line: Pair) =>
  notifyOfficersOfAdminAction({ subjectEn: subject.en, subjectEs: subject.es, linesEn: [line.en, NOT_LIVE.en], linesEs: [line.es, NOT_LIVE.es] });

export const notifyMenuDuty = (n: LineNotice & { from: Who; to: Who; source: LineSource }) =>
  send({ en: "New phone menu: who answers changed", es: "Menú telefónico nuevo: cambió quién atiende" }, {
    en: `${n.actorName} changed who answers “${n.label.en}” (${SIDE[n.side].en}): from ${who(n.from, "en")} to ${who(n.to, "en")}${inherited(n.source, "en")}.`,
    es: `${n.actorName} cambió quién atiende “${n.label.es}” (${SIDE[n.side].es}): de ${who(n.from, "es")} a ${who(n.to, "es")}${inherited(n.source, "es")}.`,
  });

export const notifyMenuHours = (n: LineNotice & { hours: Hours; readable: boolean; source: LineSource }) =>
  send({ en: "New phone menu: answering hours changed", es: "Menú telefónico nuevo: cambió el horario de atención" }, {
    en: `${n.actorName} changed the hours of “${n.label.en}” (${SIDE[n.side].en}) to ${hoursText(n.hours, n.readable, "en")}${inherited(n.source, "en")}.`,
    es: `${n.actorName} cambió el horario de “${n.label.es}” (${SIDE[n.side].es}) a ${hoursText(n.hours, n.readable, "es")}${inherited(n.source, "es")}.`,
  });

export function notifyTestNumber(kind: "added" | "verified" | "removed", actorName: string, masked: string) {
  const line: Pair =
    kind === "added" ? { en: `${actorName} added the phone menu test number ${masked}.`, es: `${actorName} agregó el número de prueba del menú telefónico ${masked}.` }
      : kind === "removed" ? { en: `${actorName} removed the phone menu test number ${masked}.`, es: `${actorName} quitó el número de prueba del menú telefónico ${masked}.` }
        : { en: `The phone menu test number ${masked} was verified by phone.`, es: `El número de prueba del menú telefónico ${masked} se verificó por teléfono.` };
  return notifyOfficersOfAdminAction({
    subjectEn: "Phone test number changed", subjectEs: "Cambió el número de prueba del teléfono",
    linesEn: [line.en, "A test number only receives test calls. It never answers the phone line."],
    linesEs: [line.es, "Un número de prueba solo recibe llamadas de prueba. Nunca atiende la línea telefónica."],
  });
}

// ── submitting, deciding and rolling back a menu version (./approval.ts) ───────────────────────────────────────────
// Version numbers, the person's name and a link. Never the typed menu, a message, a greeting or a reason for rejecting.
const REVIEW_LINK = () => `${siteUrl()}/admin/settings/phone/menu/review`;
const MENU_LINK = () => `${siteUrl()}/admin/settings/phone/menu`;
const SAME_AS_BEFORE: Pair = {
  en: "If the New phone menu switch (Settings → Phone) is on, the next call plays the newest approved version. If it is off, callers hear no change: the line still uses today’s menu.",
  es: "Si el interruptor «Nuevo menú telefónico» (Configuración → Teléfono) está activado, la siguiente llamada reproduce la versión aprobada más reciente. Si está desactivado, quienes llaman no notan ningún cambio: la línea sigue con el menú actual.",
};

/** To the President's address only. */
export const notifyMenuSubmitted = (n: { actorName: string; number: number }) =>
  notifyOfficersOfAdminAction({
    to: [mailbox("president")],
    subjectEn: "A new phone menu is waiting for your approval", subjectEs: "Hay un menú telefónico nuevo pendiente de su aprobación",
    linesEn: [`${n.actorName} submitted version ${n.number} of the phone menu for approval.`, `Review it: ${REVIEW_LINK()}`, SAME_AS_BEFORE.en],
    linesEs: [`${n.actorName} envió la versión ${n.number} del menú telefónico para su aprobación.`, `Revísela: ${REVIEW_LINK()}`, SAME_AS_BEFORE.es],
  });

/** To all four officers. */
export function notifyMenuDecision(n: { kind: "approved" | "rejected"; actorName: string; number: number }) {
  const approved = n.kind === "approved";
  return notifyOfficersOfAdminAction({
    subjectEn: approved ? "A new phone menu was approved" : "A new phone menu was rejected",
    subjectEs: approved ? "Se aprobó un menú telefónico nuevo" : "Se rechazó un menú telefónico nuevo",
    linesEn: [`${n.actorName} ${approved ? "approved" : "rejected"} version ${n.number} of the phone menu.`, `Open it: ${MENU_LINK()}`, ...(approved ? [SAME_AS_BEFORE.en] : [])],
    linesEs: [`${n.actorName} ${approved ? "aprobó" : "rechazó"} la versión ${n.number} del menú telefónico.`, `Ábrala: ${MENU_LINK()}`, ...(approved ? [SAME_AS_BEFORE.es] : [])],
  });
}

/** To all four officers. `restored` is the version whose menu is back; `number` is the new version that holds it. */
export const notifyMenuRolledBack = (n: { actorName: string; number: number; restored: number; replaced: number }) =>
  notifyOfficersOfAdminAction({
    subjectEn: "The phone menu went back to an earlier version", subjectEs: "El menú telefónico volvió a una versión anterior",
    linesEn: [`${n.actorName} went back from version ${n.replaced} to the menu of version ${n.restored}. It is now version ${n.number}.`, `Open it: ${MENU_LINK()}`, SAME_AS_BEFORE.en],
    linesEs: [`${n.actorName} volvió de la versión ${n.replaced} al menú de la versión ${n.restored}. Ahora es la versión ${n.number}.`, `Ábrala: ${MENU_LINK()}`, SAME_AS_BEFORE.es],
  });
