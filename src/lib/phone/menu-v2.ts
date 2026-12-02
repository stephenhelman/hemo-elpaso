/**
 * The "New phone menu" switch (app_settings "phone.menu_v2"; rules in ./menu-v2-rules.ts). Not a feature toggle.
 *
 *   menuV2ForCall   webhook: the menu a call arriving now should play, or null (play today's fixed menu). NEVER throws and
 *                   never waits long. Null when: the switch is off, damaged or unreadable; there is no approved version; or
 *                   the current version fails the validator. Fail CLOSED: any doubt means the fixed menu.
 *   menuV2View      the settings page: the state, who and when, and the preflight summary.
 *   setMenuV2       admin@ only (the route checks canManagePhoneRouting). Turning ON is refused unless a readable, valid
 *                   approved version exists; the preflight is run and handed back as warnings, and never blocks. The row and
 *                   its audit entry are written together; all four officers are emailed in the background. The first ON also
 *                   ends the Vice President's pre-launch approval (./menu/launch.ts).
 */
import { AuditAction, type Prisma } from "@prisma/client";
import { auditData } from "@/lib/audit";
import { inBackground } from "@/lib/background";
import { prisma } from "@/lib/db";
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
import { siteUrl } from "@/lib/site";
import type { MenuDefinition } from "./menu/definition";
import { lockCurrent } from "./menu/launch";
import { currentMenu } from "./menu/store";
import { MENU_V2_KEY, menuV2Row, readMenuV2, type MenuV2State } from "./menu-v2-rules";
import { ringLimitCounts, type RingLimitCounts } from "./ring-limits";
import { preflight, type Preflight } from "./v2/preflight";

const rawRow = async () => (await prisma.appSetting.findUnique({ where: { key: MENU_V2_KEY }, select: { value: true } }))?.value;

export interface CallMenu { versionId: string; menu: MenuDefinition }

/** The switch and the current version, read together; `timeoutMs` is the entry route's one timeout. */
export async function menuV2ForCall(
  timeoutMs: number, read: () => Promise<{ raw: unknown; current: Awaited<ReturnType<typeof currentMenu>> }> = async () => {
    const [raw, current] = await Promise.all([rawRow(), currentMenu()]);
    return { raw, current };
  },
): Promise<CallMenu | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const { raw, current } = await Promise.race([read(), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), timeoutMs); })]);
    const state = readMenuV2(raw);
    if (state.state === "damaged") console.error("[phone] the New phone menu switch row can't be read: treating it as off");
    if (state.state !== "on") return null;
    if (!current?.menu) {
      console.error("[phone] the New phone menu switch is on but no valid approved version exists: playing today's menu");
      return null;
    }
    return { versionId: current.id, menu: current.menu };
  } catch (e) {
    console.error("[phone] the New phone menu switch could not be read: treating it as off", { error: e instanceof Error ? e.name : "unknown" });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface MenuV2View {
  state: MenuV2State["state"];
  /** Who last changed it, and when. Null when it has never been set. */
  by: string | null;
  at: string | null;
  /** The current approved version, if it can be played. */
  version: { id: string; number: number } | null;
  /** A version is approved but its definition can't be read. */
  damagedVersion: boolean;
  preflight: Preflight | null;
  /** Today's ring-limit counts (counts only), or null when they can't be read. */
  limits: RingLimitCounts | null;
}

async function nameOf(id: string | null): Promise<string | null> {
  if (!id) return null;
  const p = await prisma.patient.findUnique({ where: { id }, select: { email: true, contactProfile: { select: { firstName: true, lastName: true } } } });
  if (!p) return "—";
  return `${p.contactProfile?.firstName ?? ""} ${p.contactProfile?.lastName ?? ""}`.trim() || p.email || "—";
}

export async function menuV2View(now = new Date()): Promise<MenuV2View> {
  const [raw, current] = await Promise.all([rawRow(), currentMenu()]);
  const state = readMenuV2(raw);
  const by = state.state === "damaged" ? null : await nameOf(state.setById);
  return {
    state: state.state, by, at: state.state === "damaged" || !state.setAt ? null : state.setAt.toISOString(),
    version: current?.menu ? { id: current.id, number: current.number } : null,
    damagedVersion: !!current && !current.menu,
    preflight: current?.menu ? await preflight(current.menu, now).catch(() => null) : null,
    limits: await ringLimitCounts(now).catch(() => null),
  };
}

export interface Actor { id: string; name: string }
export type SetResult =
  | { ok: true; changed: boolean; preflight: Preflight | null }
  | { ok: false; error: "no_valid_version" };

export async function setMenuV2(actor: Actor, on: boolean, now = new Date()): Promise<SetResult> {
  const current = await currentMenu();
  // turning it ON needs a version the line can play; turning it OFF is always allowed
  if (on && !current?.menu) return { ok: false, error: "no_valid_version" };
  const value = menuV2Row(on, actor.id, now) as unknown as Prisma.InputJsonValue;
  const changed = await prisma.$transaction(async (tx) => {
    // the first switch-on ends the pre-launch approval exception: not while an approval is being decided
    if (on) await lockCurrent(tx);
    const before = readMenuV2((await tx.appSetting.findUnique({ where: { key: MENU_V2_KEY }, select: { value: true } }))?.value);
    if (before.state === (on ? "on" : "off")) return false;
    await tx.appSetting.upsert({ where: { key: MENU_V2_KEY }, create: { key: MENU_V2_KEY, value, updatedBy: actor.id }, update: { value, updatedBy: actor.id } });
    await tx.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: actor.id, action: on ? AuditAction.PHONE_MENU_V2_ON : AuditAction.PHONE_MENU_V2_OFF, resourceType: "PhoneMenuV2", resourceId: MENU_V2_KEY,
        details: on ? "New phone menu switched on" : "New phone menu switched off", changes: { on, versionId: current?.id ?? null, was: before.state },
      }),
    });
    return true;
  });
  if (changed) inBackground("phone-menu-v2-notice", () => notifyMenuV2({ on, actorName: actor.name, versionNumber: current?.number ?? null }));
  return { ok: true, changed, preflight: on && current?.menu ? await preflight(current.menu, now).catch(() => null) : null };
}

type Notice = { on: boolean; actorName: string; versionNumber: number | null };

/** All four officers, both languages in one message. A name, a version number and a link; nothing about any caller. */
export function menuV2NoticeFor(n: Notice) {
  const link = `${siteUrl()}/admin/settings/phone`;
  const v = n.versionNumber;
  if (!n.on) {
    return {
      subjectEn: "New phone menu switched off", subjectEs: "Nuevo menú telefónico desactivado",
      linesEn: [`${n.actorName} switched off the New phone menu. New calls hear today’s menu again. A call already in progress finishes on the menu it started with.`, link],
      linesEs: [`${n.actorName} desactivó el nuevo menú telefónico. Las llamadas nuevas vuelven a oír el menú actual. Una llamada en curso termina con el menú con el que empezó.`, link],
    };
  }
  return {
    subjectEn: "New phone menu switched on", subjectEs: "Nuevo menú telefónico activado",
    linesEn: [`${n.actorName} switched on the New phone menu${v ? ` (version ${v} is playing)` : ""}. New calls hear the newest approved menu, and a newly approved version plays on the next call.`, link],
    linesEs: [`${n.actorName} activó el nuevo menú telefónico${v ? ` (se reproduce la versión ${v})` : ""}. Las llamadas nuevas oyen el menú aprobado más reciente, y una versión recién aprobada se reproduce en la siguiente llamada.`, link],
  };
}
const notifyMenuV2 = (n: Notice) => notifyOfficersOfAdminAction(menuV2NoticeFor(n));
