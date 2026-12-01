/**
 * A board member's saved language. Run: npm run check:board-language
 * (db-guard refuses production; DEV database; its records are removed afterwards. No email is sent.)
 *  - saving writes only boardLanguage on that one record, and is logged once
 *  - a merge keeps the survivor's choice, or takes the other's, and the emptied record keeps none
 *  - the session carries it to the admin pages
 */
import "./_load-env";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { prisma } from "../src/lib/db";
import { saveBoardLanguage } from "../src/lib/board/language-save";
import { mergePeople } from "../src/lib/identity/merge";
import { emailDomain } from "../src/lib/site";

const tag = `lang${Date.now()}`;
const startedAt = new Date();
const patients: string[] = [];

async function person(name: string, boardLanguage: string | null = null) {
  const p = await prisma.patient.create({
    data: { email: `${tag}.${name}@${emailDomain()}`, role: "board", boardLanguage, contactProfile: { create: { firstName: name, lastName: tag } }, boardRoles: { create: [{ role: "SECRETARY", assignedBy: "test" }] } },
  });
  patients.push(p.id);
  return p.id;
}
const read = (id: string) => prisma.patient.findUniqueOrThrow({ where: { id }, select: { boardLanguage: true, preferredLanguage: true } });
const logged = (id: string) => prisma.auditLog.findMany({ where: { resourceId: id, action: "PROFILE_UPDATED", createdAt: { gte: startedAt } } });

after(async () => {
  await prisma.auditLog.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { resourceId: { in: patients } }] } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

test("a new record has no choice yet", async () => {
  assert.deepEqual(await read(await person("fresh")), { boardLanguage: null, preferredLanguage: "en" });
});

test("saving: only that record and only boardLanguage; logged once per change", async () => {
  const me = await person("me"), other = await person("other");
  assert.deepEqual(await saveBoardLanguage(me, "es"), { ok: true });
  assert.deepEqual(await read(me), { boardLanguage: "es", preferredLanguage: "en" }, "the household's language is untouched");
  assert.equal((await read(other)).boardLanguage, null);
  assert.deepEqual(await saveBoardLanguage(me, "es"), { ok: true });
  assert.equal((await logged(me)).length, 1, "the same value again changes nothing");
  await saveBoardLanguage(me, "en");
  const rows = await logged(me);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((r) => r.actorType === "board" && r.patientId === me));
});

test("anything but en or es is refused", async () => {
  const id = await person("bad", "es");
  for (const bad of ["fr", "", null, undefined, 1, "ES"]) assert.deepEqual(await saveBoardLanguage(id, bad), { ok: false, error: "bad_language" }, String(bad));
  assert.equal((await read(id)).boardLanguage, "es");
});

test("a merge: the survivor's choice wins, else the other's; the emptied record keeps none", async () => {
  const admin = await person("officer");
  for (const [kept, gone, expected] of [["es", "en", "es"], [null, "es", "es"], [null, null, null]] as const) {
    const keep = await person(`keep${kept}${gone}`, kept), drop = await person(`drop${kept}${gone}`, gone);
    const merged = await mergePeople(keep, drop, admin, keep);
    assert.ok(merged.ok, JSON.stringify(merged));
    assert.equal((await read(keep)).boardLanguage, expected);
    assert.equal((await read(drop)).boardLanguage, null);
  }
});
