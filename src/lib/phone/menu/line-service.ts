/**
 * Who answers a line of the new menu, and when: changed at once by the settings admin account (the routes check
 * canManagePhoneRouting), with no approval. Each change is saved with its audit entry (ids only) under a row lock, and
 * all four officers are emailed afterwards. The live phone line reads them on every call while the New phone menu switch is on.
 */
import { AuditAction, Prisma } from "@prisma/client";
import { auditData } from "@/lib/audit";
import { inBackground } from "@/lib/background";
import { prisma } from "@/lib/db";
import { hoepNumber } from "@/lib/twilio/config";
import { maskNumber } from "@/lib/twilio/mode";
import { checkHours, parseRouting } from "../definitions";
import type { Actor } from "../service";
import { checkMenu, type MenuLang } from "./definition";
import { changeEntry, lineInput, type EntryChange } from "./duty";
import { MENU_DUTY_KEY, MENU_HOURS_KEY, lineSettings, type LineSettings, type LineSources } from "./lines";
import { notifyMenuDuty, notifyMenuHours, type Who } from "./notify";
import { ownerFacts } from "./owners";
import { readBackups } from "./backups";
import { currentMenu, lockLineRows, readLineSources } from "./store";
import { checkAssignment } from "./targets";

export type LineError = "in_backups" | "bad_request" | "unknown_option" | "unknown_number" | "language" | "bad_hours" | "damaged" | "no_change";
export type LineResult = { ok: true } | { ok: false; error: LineError };
const fail = (error: LineError) => ({ ok: false, error }) as const;

type Db = Prisma.TransactionClient | typeof prisma;
export type RingOptions = Map<string, { label: { en: string; es: string }; inCurrent: boolean; inDraft: boolean }>;

/** The ring groups that have lines: those of the current version and of the open draft (whose names win). */
export async function ringOptions(db: Db = prisma): Promise<RingOptions> {
  const current = await currentMenu(db);
  const open = await db.phoneMenuVersion.findFirst({ where: { status: { in: ["draft", "submitted"] } }, select: { definition: true } });
  const draft = open ? checkMenu(open.definition, "draft") : null;
  const out: RingOptions = new Map();
  for (const [menu, from] of [[current?.menu, "inCurrent"], [draft?.ok ? draft.menu : null, "inDraft"]] as const) {
    for (const o of menu?.options ?? []) {
      if (o.type !== "ring") continue;
      const was = out.get(o.id);
      out.set(o.id, { label: { en: o.en.label || was?.label.en || o.id, es: o.es.label || was?.label.es || o.id }, inCurrent: !!was?.inCurrent || from === "inCurrent", inDraft: !!was?.inDraft || from === "inDraft" });
    }
  }
  return out;
}

interface Saved { label: { en: string; es: string }; language: MenuLang; before: LineSettings; after: LineSettings; sources: LineSources }

/** Lock the setting's row, apply one entry change to what is there now, save and audit together. */
async function change(
  actor: Actor, kind: "duty" | "hours", optionId: string, language: MenuLang,
  decide: (tx: Prisma.TransactionClient, sources: LineSources) => Promise<EntryChange | LineError>,
): Promise<({ ok: true } & Saved) | { ok: false; error: LineError }> {
  const key = kind === "duty" ? MENU_DUTY_KEY : MENU_HOURS_KEY;
  return prisma.$transaction(async (tx) => {
    if (kind === "duty") await lockLineRows(tx, "both"); // backups first, then duty: the same order as saving backups (./backup-service.ts)
    else {
      await tx.appSetting.createMany({ data: [{ key, value: {} }], skipDuplicates: true });
      await tx.$queryRaw`SELECT "key" FROM app_settings WHERE "key" = ${key} FOR UPDATE`;
    }
    const option = (await ringOptions(tx)).get(optionId);
    if (!option) return fail("unknown_option");
    const sources = await readLineSources(tx);
    const decided = await decide(tx, sources);
    if (typeof decided === "string") return fail(decided);
    const changed = changeEntry(sources[kind], optionId, language, decided);
    if (!changed.ok) return changed;
    const next = { ...sources, [kind]: changed.next };
    const before = lineSettings(sources, optionId, language), after = lineSettings(next, optionId, language);
    await tx.appSetting.update({ where: { key }, data: { value: changed.next as Prisma.InputJsonValue, updatedBy: actor.id } });
    await tx.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: actor.id, action: kind === "duty" ? AuditAction.PHONE_MENU_DUTY_CHANGED : AuditAction.PHONE_MENU_HOURS_CHANGED,
        resourceType: "PhoneMenuLine", resourceId: `${optionId}.${language}`, details: "Phone menu line",
        changes: kind === "duty"
          ? { optionId, language, fromNumberId: before.numberId, toNumberId: after.numberId, source: after.dutySource }
          : { optionId, language, hours: after.hours ? `${after.hours.days.join("")} ${after.hours.start}-${after.hours.end}` : "any", source: after.hoursSource },
      }),
    });
    return { ok: true as const, label: option.label, language, before, after, sources: next };
  }, { timeout: 15_000 });
}

/** Body: { optionId, language, duty: "inherit" | null (nobody) | a duty number id }. */
export async function setLineDuty(actor: Actor, body: unknown): Promise<LineResult> {
  const input = lineInput(body, "duty");
  if (!input || (input.value !== null && (typeof input.value !== "string" || !input.value))) return fail("bad_request");
  const { optionId, language, value } = input;
  const r = await change(actor, "duty", optionId, language, async (tx, sources) => {
    if (value === "inherit") return { clear: true };
    if (value !== null) {
      const routing = parseRouting(sources.routing);
      const { ownerOf } = await ownerFacts(routing.numbers.map((n) => n.ownerId), tx);
      const checked = checkAssignment(value as string, routing, ownerOf, language, hoepNumber());
      if (checked !== "ok") return checked;
      // the person on duty for a line and language cannot also be one of its backups
      const owner = routing.numbers.find((n) => n.id === value)?.ownerId;
      if (owner && readBackups(sources.backups, optionId, language).ids.includes(owner)) return "in_backups";
    }
    return { clear: false, value };
  });
  if (!r.ok) return r;
  inBackground("phone-menu-duty-notice", async () => {
    const routing = parseRouting(r.sources.routing);
    const { people } = await ownerFacts(routing.numbers.map((n) => n.ownerId));
    const who = (numberId: string | null): Who => {
      const n = routing.numbers.find((x) => x.id === numberId);
      return n ? { name: people.find((p) => p.id === n.ownerId)?.name ?? null, masked: maskNumber(n.number) } : null;
    };
    await notifyMenuDuty({ actorName: actor.name, label: r.label, side: language, from: who(r.before.numberId), to: who(r.after.numberId), source: r.after.dutySource });
  });
  return { ok: true };
}

/** Body: { optionId, language, hours: "inherit" | null (any time) | { days, start, end } }. */
export async function setLineHours(actor: Actor, body: unknown): Promise<LineResult> {
  const input = lineInput(body, "hours");
  if (!input) return fail("bad_request");
  const { optionId, language, value } = input;
  const checked = value === "inherit" ? null : checkHours(value);
  if (checked && !checked.ok) return fail("bad_hours");
  const r = await change(actor, "hours", optionId, language, async () => (checked?.ok ? { clear: false, value: checked.hours } : { clear: true }));
  if (!r.ok) return r;
  inBackground("phone-menu-hours-notice", () => notifyMenuHours({ actorName: actor.name, label: r.label, side: language, hours: r.after.hours, readable: r.after.hoursReadable, source: r.after.hoursSource }));
  return { ok: true };
}
