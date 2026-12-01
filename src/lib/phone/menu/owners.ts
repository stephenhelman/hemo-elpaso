/** What the line may know about the owners of duty numbers: board role, pledge, language tags. */
import type { Prisma } from "@prisma/client";
import { PLEDGE_VERSION } from "@/content/legal/pledge";
import { prisma } from "@/lib/db";
import { readSettings } from "../members";
import { boardPeople } from "../store";
import type { OwnerFacts } from "./targets";

type Db = Prisma.TransactionClient | typeof prisma;

export async function ownerFacts(ownerIds: readonly string[], db: Db = prisma) {
  const ids = Array.from(new Set(ownerIds));
  const people = await boardPeople(db);
  const members = await db.phoneMember.findMany({ where: { patientId: { in: ids } } });
  const pledges = await db.confidentialityPledge.findMany({ where: { patientId: { in: ids }, version: PLEDGE_VERSION, voidedAt: null }, select: { patientId: true } });
  return {
    people,
    ownerOf: (ownerId: string): OwnerFacts => {
      const settings = readSettings(members.find((m) => m.patientId === ownerId) ?? null);
      return {
        onBoard: people.some((p) => p.id === ownerId), pledged: pledges.some((p) => p.patientId === ownerId),
        speaksEn: settings.speaksEn, speaksEs: settings.speaksEs,
      };
    },
  };
}
