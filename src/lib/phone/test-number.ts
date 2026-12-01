/**
 * The settings admin account's own number for phone menu TEST calls: one JSON row in app_settings
 * ("phone.test_number"), in the shape of a duty number. It is not part of phone.routing, so it can never be chosen to
 * answer a line, and the phone line never rings it. Reading only: changes are ./test-number-service.ts.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { emptyRouting, parseRouting, type DutyNumber, type Routing } from "./definitions";
import { TEST_NUMBER_KEY } from "./menu/lines";

type Db = Prisma.TransactionClient | typeof prisma;

/** The stored value, trusting nothing: a damaged one is no number at all. */
export const parseTestNumber = (raw: unknown): DutyNumber | null => parseRouting({ numbers: [raw] }).numbers[0] ?? null;

export async function readTestNumber(db: Db = prisma): Promise<DutyNumber | null> {
  const row = await db.appSetting.findUnique({ where: { key: TEST_NUMBER_KEY }, select: { value: true } });
  return parseTestNumber(row?.value);
}

/** The test number dressed as a routing, so the duty numbers' verification rules (./change.ts) apply to it unchanged. */
export const asRouting = (n: DutyNumber | null): Routing => ({ ...emptyRouting(), numbers: n ? [n] : [] });
