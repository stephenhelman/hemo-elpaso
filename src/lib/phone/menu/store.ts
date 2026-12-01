/** Reading menu versions and the line settings. Nothing is written yet. Reads are not cached. */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ROUTING_KEY } from "../store";
import { checkMenu, type MenuDefinition } from "./definition";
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
  const rows = await db.appSetting.findMany({ where: { key: { in: [ROUTING_KEY, MENU_DUTY_KEY, MENU_HOURS_KEY] } }, select: { key: true, value: true } });
  const value = (key: string): unknown => rows.find((r) => r.key === key)?.value;
  return { routing: value(ROUTING_KEY), duty: value(MENU_DUTY_KEY), hours: value(MENU_HOURS_KEY) };
}
