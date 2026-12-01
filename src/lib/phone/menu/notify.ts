/**
 * Tell all four officer addresses about changes to the new menu's duty, hours and test number. Board members' names and
 * MASKED numbers only. Saving a draft emails nobody.
 */
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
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
