/**
 * Tell all four officer addresses about changes to the new menu's duty, hours and test number. Board members' names and
 * MASKED numbers only. Saving a draft emails nobody.
 */
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
import { prisma } from "@/lib/db";
import { mailbox, siteUrl } from "@/lib/site";
import type { Hours } from "../definitions";
import { MENU_V2_KEY, readMenuV2 } from "../menu-v2-rules";
import type { MenuLang } from "./definition";
import type { LineSource } from "./lines";
import { currentMenu } from "./store";

type Pair = { en: string; es: string };
/**
 * What every phone-menu notice says about whether callers are affected, chosen from the New phone menu switch WHEN THE EMAIL
 * IS BUILT (not when the change was made). "On" means the switch is on AND a version the line can play exists, which is what
 * a call needs. If the switch can't be read the line is left out: better silent than wrong.
 */
const SWITCH_OFF: Pair = {
  en: "The phone line still plays today's menu; this takes effect when the New phone menu switch is turned on.",
  es: "La línea telefónica sigue con el menú actual; esto se aplica cuando se active el interruptor «Nuevo menú telefónico».",
};
const SWITCH_ON: Pair = {
  en: "The phone line plays the new menu: this applies from the next call.",
  es: "La línea telefónica reproduce el menú nuevo: esto se aplica desde la próxima llamada.",
};
export type SwitchRead = () => Promise<"on" | "off">;
export const readSwitch: SwitchRead = async () => {
  const [row, current] = await Promise.all([prisma.appSetting.findUnique({ where: { key: MENU_V2_KEY }, select: { value: true } }), currentMenu()]);
  return readMenuV2(row?.value).state === "on" && current?.menu ? "on" : "off";
};
/** The line for the switch's state now, or null when it can't be read. Never throws. */
export async function switchLine(read: SwitchRead = readSwitch): Promise<Pair | null> {
  try {
    return (await read()) === "on" ? SWITCH_ON : SWITCH_OFF;
  } catch (e) {
    console.error("[phone] the New phone menu switch could not be read for a notice: the line is left out", { error: e instanceof Error ? e.name : "unknown" });
    return null;
  }
}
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

const send = async (subject: Pair, line: Pair, read?: SwitchRead) => {
  const live = await switchLine(read);
  return notifyOfficersOfAdminAction({ subjectEn: subject.en, subjectEs: subject.es, linesEn: [line.en, ...(live ? [live.en] : [])], linesEs: [line.es, ...(live ? [live.es] : [])] });
};

export const notifyMenuDuty = (n: LineNotice & { from: Who; to: Who; source: LineSource }, read?: SwitchRead) =>
  send({ en: "New phone menu: who answers changed", es: "Menú telefónico nuevo: cambió quién atiende" }, {
    en: `${n.actorName} changed who answers “${n.label.en}” (${SIDE[n.side].en}): from ${who(n.from, "en")} to ${who(n.to, "en")}${inherited(n.source, "en")}.`,
    es: `${n.actorName} cambió quién atiende “${n.label.es}” (${SIDE[n.side].es}): de ${who(n.from, "es")} a ${who(n.to, "es")}${inherited(n.source, "es")}.`,
  }, read);

export const notifyMenuHours = (n: LineNotice & { hours: Hours; readable: boolean; source: LineSource }, read?: SwitchRead) =>
  send({ en: "New phone menu: answering hours changed", es: "Menú telefónico nuevo: cambió el horario de atención" }, {
    en: `${n.actorName} changed the hours of “${n.label.en}” (${SIDE[n.side].en}) to ${hoursText(n.hours, n.readable, "en")}${inherited(n.source, "en")}.`,
    es: `${n.actorName} cambió el horario de “${n.label.es}” (${SIDE[n.side].es}) a ${hoursText(n.hours, n.readable, "es")}${inherited(n.source, "es")}.`,
  }, read);

const nameList = (names: readonly (string | null)[], lang: MenuLang) =>
  names.length ? names.map((n) => n ?? (lang === "es" ? "una persona que ya no está en la junta" : "a former board member")).join(", ") : lang === "es" ? "nadie" : "nobody";

/** Names only: never a number. */
export const notifyMenuBackups = (n: LineNotice & { from: readonly (string | null)[]; to: readonly (string | null)[] }, read?: SwitchRead) =>
  send({ en: "New phone menu: backups changed", es: "Menú telefónico nuevo: cambiaron los suplentes" }, {
    en: `${n.actorName} changed the backups for “${n.label.en}” (${SIDE[n.side].en}): from ${nameList(n.from, "en")} to ${nameList(n.to, "en")}. Backups are rung in turn, one at a time, when the person on duty does not take the call.`,
    es: `${n.actorName} cambió los suplentes de “${n.label.es}” (${SIDE[n.side].es}): de ${nameList(n.from, "es")} a ${nameList(n.to, "es")}. Los suplentes reciben la llamada por turno, uno a la vez, cuando quien está de guardia no la contesta.`,
  }, read);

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
/** To the President's address only. */
export async function notifyMenuSubmitted(n: { actorName: string; number: number }, read?: SwitchRead) {
  const live = await switchLine(read);
  return notifyOfficersOfAdminAction({
    to: [mailbox("president")],
    subjectEn: "A new phone menu is waiting for your approval", subjectEs: "Hay un menú telefónico nuevo pendiente de su aprobación",
    linesEn: [`${n.actorName} submitted version ${n.number} of the phone menu for approval.`, `Review it: ${REVIEW_LINK()}`, ...(live ? [live.en] : [])],
    linesEs: [`${n.actorName} envió la versión ${n.number} del menú telefónico para su aprobación.`, `Revísela: ${REVIEW_LINK()}`, ...(live ? [live.es] : [])],
  });
}

const PRE_LAUNCH_VP: Pair = { en: "Approved by the Vice President before launch.", es: "Aprobado por la vicepresidencia antes del lanzamiento." };

/** To all four officers. `preLaunchVp`: approved under the pre-launch exception (./launch.ts), which the notice says. */
export async function notifyMenuDecision(n: { kind: "approved" | "rejected"; actorName: string; number: number; preLaunchVp?: boolean }, read?: SwitchRead) {
  const approved = n.kind === "approved";
  const live = await switchLine(read);
  return notifyOfficersOfAdminAction({
    subjectEn: approved ? "A new phone menu was approved" : "A new phone menu was rejected",
    subjectEs: approved ? "Se aprobó un menú telefónico nuevo" : "Se rechazó un menú telefónico nuevo",
    linesEn: [`${n.actorName} ${approved ? "approved" : "rejected"} version ${n.number} of the phone menu.`, ...(n.preLaunchVp ? [PRE_LAUNCH_VP.en] : []), `Open it: ${MENU_LINK()}`, ...(live ? [live.en] : [])],
    linesEs: [`${n.actorName} ${approved ? "aprobó" : "rechazó"} la versión ${n.number} del menú telefónico.`, ...(n.preLaunchVp ? [PRE_LAUNCH_VP.es] : []), `Ábrala: ${MENU_LINK()}`, ...(live ? [live.es] : [])],
  });
}

/** To all four officers. `restored` is the version whose menu is back; `number` is the new version that holds it. */
export async function notifyMenuRolledBack(n: { actorName: string; number: number; restored: number; replaced: number }, read?: SwitchRead) {
  const live = await switchLine(read);
  return notifyOfficersOfAdminAction({
    subjectEn: "The phone menu went back to an earlier version", subjectEs: "El menú telefónico volvió a una versión anterior",
    linesEn: [`${n.actorName} went back from version ${n.replaced} to the menu of version ${n.restored}. It is now version ${n.number}.`, `Open it: ${MENU_LINK()}`, ...(live ? [live.en] : [])],
    linesEs: [`${n.actorName} volvió de la versión ${n.replaced} al menú de la versión ${n.restored}. Ahora es la versión ${n.number}.`, `Ábrala: ${MENU_LINK()}`, ...(live ? [live.es] : [])],
  });
}
