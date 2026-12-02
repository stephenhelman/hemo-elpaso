/**
 * Who backs up a line of the new menu: changed at once by the settings admin account (the route checks
 * canManagePhoneRouting), with no approval. The whole list for one option and language is replaced each time. Saved with its
 * audit entry (ids only) under row locks, then all four officers are emailed (names, never numbers) in the background.
 *
 * Refused: more than BACKUP.listed, duplicates, a person who is not on the board, a person not tagged with that language on
 * My phone (the same rule as assigning duty), the person on duty for that line and language (they cannot back themselves up),
 * an option that doesn't exist, a stored row that can't be read. Everything else (no pledge, no verified number, "available"
 * off, outside their own hours) is a WARNING on the page and a skip at call time.
 *
 * LOCK ORDER, always: the backups row, then the duty row (./line-service.ts takes them in the same order for a duty change),
 * so a duty swap and a list edit can't each pass the other's check.
 */
import { AuditAction, type Prisma } from "@prisma/client";
import { auditData } from "@/lib/audit";
import { inBackground } from "@/lib/background";
import { prisma } from "@/lib/db";
import { parseRouting } from "../definitions";
import { memberFactsMany } from "../members";
import type { Actor } from "../service";
import { boardPeople } from "../store";
import { MENU_BACKUPS_KEY, backupsInput, readBackups } from "./backups";
import type { MenuLang } from "./definition";
import { changeEntry } from "./duty";
import { lineSettings } from "./lines";
import { notifyMenuBackups } from "./notify";
import { lockLineRows, readLineSources } from "./store";
import { ringOptions } from "./line-service";

export type BackupError = "bad_request" | "too_many" | "duplicate" | "unknown_option" | "not_board" | "language" | "is_duty" | "damaged" | "no_change";
export type BackupResult = { ok: true } | { ok: false; error: BackupError };
const fail = (error: BackupError) => ({ ok: false, error }) as const;

/** Body: { optionId, language, backups: string[] } (patient ids, in the order listed; [] clears the list). */
export async function setLineBackups(actor: Actor, body: unknown): Promise<BackupResult> {
  const input = backupsInput(body);
  if (typeof input === "string") return fail(input);
  const { optionId, language, ids } = input;

  const r = await prisma.$transaction(async (tx) => {
    await lockLineRows(tx, "both");
    const option = (await ringOptions(tx)).get(optionId);
    if (!option) return fail("unknown_option");
    const sources = await readLineSources(tx);
    const before = readBackups(sources.backups, optionId, language);

    const people = await boardPeople(tx);
    const boardIds = new Set(people.map((p) => p.id));
    const routing = parseRouting(sources.routing);
    if (!ids.every((id) => boardIds.has(id))) return fail("not_board");
    const members = await memberFactsMany(ids, routing, boardIds, tx);
    if (!ids.every((id) => { const f = members.get(id)?.facts; return f && (language === "es" ? f.speaksEs : f.speaksEn); })) return fail("language");
    const dutyNumber = routing.numbers.find((n) => n.id === lineSettings(sources, optionId, language).numberId);
    if (dutyNumber && ids.includes(dutyNumber.ownerId)) return fail("is_duty");

    const decided = ids.length ? { clear: false as const, value: ids } : { clear: true as const };
    const changed = changeEntry(sources.backups, optionId, language, decided);
    if (!changed.ok) return fail(changed.error);
    await tx.appSetting.update({ where: { key: MENU_BACKUPS_KEY }, data: { value: changed.next as Prisma.InputJsonValue, updatedBy: actor.id } });
    await tx.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: actor.id, action: AuditAction.PHONE_MENU_BACKUPS_CHANGED,
        resourceType: "PhoneMenuLine", resourceId: `${optionId}.${language}`, details: "Phone menu line backups",
        changes: { optionId, language, fromIds: before.ids, toIds: ids },
      }),
    });
    const names = (list: readonly string[]) => list.map((id) => people.find((p) => p.id === id)?.name ?? null);
    return { ok: true as const, label: option.label, language, from: names(before.ids), to: names(ids) };
  }, { timeout: 15_000 });

  if (!r.ok) return r;
  inBackground("phone-menu-backups-notice", () => notifyMenuBackups({ actorName: actor.name, label: r.label, side: r.language as MenuLang, from: r.from, to: r.to }));
  return { ok: true };
}
