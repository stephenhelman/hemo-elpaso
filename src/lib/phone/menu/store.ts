/** Reading menu versions and the line settings. Nothing is written yet. Reads are not cached. */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ROUTING_KEY } from "../store";
import { checkMenu, type MenuDefinition } from "./definition";
import { MENU_BACKUPS_KEY } from "./backups";
import { MENU_DUTY_KEY, MENU_HOURS_KEY, type LineSources } from "./lines";

type Db = Prisma.TransactionClient | typeof prisma;

export interface CurrentMenu {
  id: string;
  number: number;
  origin: string;
  approvedAt: Date;
  /** null: the stored definition doesn't pass the validator. */
  menu: MenuDefinition | null;
}

/** The current version is the one approved last. */
export async function currentMenu(db: Db = prisma): Promise<CurrentMenu | null> {
  const row = await db.phoneMenuVersion.findFirst({
    where: { status: "approved" }, orderBy: [{ approvedAt: "desc" }, { number: "desc" }],
    select: { id: true, number: true, origin: true, approvedAt: true, definition: true },
  });
  if (!row?.approvedAt) return null;
  const checked = checkMenu(row.definition, "complete");
  return { id: row.id, number: row.number, origin: row.origin, approvedAt: row.approvedAt, menu: checked.ok ? checked.menu : null };
}

export async function readLineSources(db: Db = prisma): Promise<LineSources> {
  const rows = await db.appSetting.findMany({ where: { key: { in: [ROUTING_KEY, MENU_DUTY_KEY, MENU_HOURS_KEY, MENU_BACKUPS_KEY] } }, select: { key: true, value: true } });
  const value = (key: string): unknown => rows.find((r) => r.key === key)?.value;
  return { routing: value(ROUTING_KEY), duty: value(MENU_DUTY_KEY), hours: value(MENU_HOURS_KEY), backups: value(MENU_BACKUPS_KEY) };
}

/**
 * Make sure the backups row and the duty row exist and lock them, in that order and always that order: a change of duty and a
 * change of backups each check the other's row, and this keeps them from passing each other's check. Inside a transaction.
 */
export async function lockLineRows(tx: Prisma.TransactionClient, which: "backups" | "both"): Promise<void> {
  const keys = which === "both" ? [MENU_BACKUPS_KEY, MENU_DUTY_KEY] : [MENU_BACKUPS_KEY];
  for (const key of keys) {
    await tx.appSetting.createMany({ data: [{ key, value: {} }], skipDuplicates: true });
    await tx.$queryRaw`SELECT "key" FROM app_settings WHERE "key" = ${key} FOR UPDATE`;
  }
}
