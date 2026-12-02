/**
 * Two records became one (lib/identity/merge.ts): the merged-away person's id is replaced by the survivor's in every backup
 * list, so they keep backing up the lines they backed up. If the survivor is already in the list the duplicate is dropped.
 * Returns how many lists changed. No audit entry of its own: the merge writes one.
 */
import type { Prisma } from "@prisma/client";
import { MENU_BACKUPS_KEY } from "./backups";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

export async function repointBackups(tx: Prisma.TransactionClient, fromId: string, toId: string): Promise<number> {
  const row = await tx.appSetting.findUnique({ where: { key: MENU_BACKUPS_KEY }, select: { value: true } });
  if (!row) return 0;
  await tx.$queryRaw`SELECT "key" FROM app_settings WHERE "key" = ${MENU_BACKUPS_KEY} FOR UPDATE`;
  const stored = (await tx.appSetting.findUnique({ where: { key: MENU_BACKUPS_KEY }, select: { value: true } }))?.value;
  if (!isObj(stored)) return 0;
  let changed = 0;
  const next: Obj = {};
  for (const [optionId, option] of Object.entries(stored)) {
    if (!isObj(option)) { next[optionId] = option; continue; }
    const out: Obj = {};
    for (const [lang, list] of Object.entries(option)) {
      if (!Array.isArray(list) || !list.includes(fromId)) { out[lang] = list; continue; }
      const moved = list.map((id) => (id === fromId ? toId : id));
      out[lang] = moved.filter((id, i) => moved.indexOf(id) === i);
      changed++;
    }
    next[optionId] = out;
  }
  if (changed) await tx.appSetting.update({ where: { key: MENU_BACKUPS_KEY }, data: { value: next as Prisma.InputJsonValue } });
  return changed;
}
