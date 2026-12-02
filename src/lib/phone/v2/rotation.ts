/**
 * Which backup is rung first on a ring line. One counter per option and language (table phone_backup_rotation: no caller
 * and no member data), advanced by ONE atomic upsert when a call enters tier 2, so two calls at once get different
 * numbers. The start position is that counter mod the stored list's length, worked out by the caller, so a list that
 * grows or shrinks just continues from wherever the counter is.
 */
import { prisma } from "@/lib/db";
import type { MenuLang } from "../menu/definition";

type Db = Pick<typeof prisma, "$queryRaw">;

/** The counter BEFORE this call (0 the first time). Throws on a database failure: the caller starts at 0 and logs a code. */
export async function advanceRotation(optionId: string, language: MenuLang, db: Db = prisma): Promise<number> {
  const rows = await db.$queryRaw<{ before: number }[]>`
    INSERT INTO phone_backup_rotation ("optionId", "language", "cursor", "updatedAt") VALUES (${optionId}, ${language}, 1, now())
    ON CONFLICT ("optionId", "language") DO UPDATE SET "cursor" = (phone_backup_rotation."cursor" + 1) % 1000000, "updatedAt" = now()
    RETURNING "cursor" - 1 AS before`;
  const before = Number(rows[0]?.before);
  return Number.isInteger(before) && before >= 0 ? before : 0;
}
