/** For checks: set a phone toggle on the DEV database, and put back whatever was there. */
import { prisma } from "../src/lib/db";

type Key = "phone_system" | "phone_dialer";
type Row = Awaited<ReturnType<typeof prisma.featureFlag.findUnique>>;

export const setFlag = (key: Key, enabled: boolean) =>
  prisma.featureFlag.upsert({
    where: { key }, create: { key, enabled, enabledAt: enabled ? new Date() : null }, update: { enabled, enabledAt: enabled ? new Date() : null },
  });
export const saveFlag = (key: Key): Promise<Row> => prisma.featureFlag.findUnique({ where: { key } });
export async function restoreFlag(key: Key, before: Row) {
  await prisma.featureFlag.deleteMany({ where: { key } });
  if (before) await prisma.featureFlag.create({ data: before });
}
export const setPhoneSystem = (enabled: boolean) => setFlag("phone_system", enabled);
export const savePhoneSystem = () => saveFlag("phone_system");
export const restorePhoneSystem = (before: Row) => restoreFlag("phone_system", before);
