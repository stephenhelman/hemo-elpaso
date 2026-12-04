/**
 * Retention job. Run: npm run check:retention   (db-guard refuses production; DEV database, throw-away rows deleted after)
 *  - tokens are cleared only for events that ended > 30 days ago
 *  - email logs > 1 year and audit logs > 3 years are deleted, newer ones kept
 *  - signed pledges are deleted 7 years after the member left the board, not before and not while on the board
 *  - an inactive household is LISTED, an active one is not, and nothing is deleted
 */
import "./_load-env";
import assert from "node:assert/strict";
import { test, after } from "node:test";
import { prisma } from "../src/lib/db";
import { clearEndedEventTokens, purgeOldLogs, purgeOldPledges, listInactiveHouseholds, CLEARED_PREFIX } from "../src/lib/retention";

const DAY = 864e5;
const ago = (d: number) => new Date(Date.now() - d * DAY);
const tag = `rt${Date.now()}`;
const patients: string[] = [];
const events: string[] = [];
const auditIds: string[] = [];
const emailIds: string[] = [];

after(async () => {
  await prisma.confidentialityPledge.deleteMany({ where: { personName: { contains: tag } } });
  await prisma.event.deleteMany({ where: { id: { in: events } } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.auditLog.deleteMany({ where: { id: { in: auditIds } } });
  await prisma.emailLog.deleteMany({ where: { id: { in: emailIds } } });
  await prisma.$disconnect();
});

const mkPatient = async (name: string, created: Date) => {
  const p = await prisma.patient.create({
    data: {
      email: `${tag}.${name}@example.org`, role: "patient", source: "phone", createdAt: created, updatedAt: created,
      contactProfile: { create: { firstName: name, lastName: tag, createdAt: created, updatedAt: created } },
    },
  });
  patients.push(p.id);
  return p.id;
};
const mkEvent = async (name: string, endedDaysAgo: number) => {
  const end = ago(endedDaysAgo);
  const e = await prisma.event.create({
    data: { slug: `${tag}-${name}`, titleEn: "T", titleEs: "T", eventDate: new Date(end.getTime() - 3 * 3600e3), endDate: end, location: "X", status: "published" },
  });
  events.push(e.id);
  return e.id;
};

test("event tokens: cleared after 30 days, kept before", async () => {
  const oldEv = await mkEvent("old", 40);
  const newEv = await mkEvent("new", 5);
  const pid = await mkPatient("tok", ago(10));
  const rsvp = (eventId: string) =>
    prisma.rsvp.create({ data: { eventId, patientId: pid, attendeeCount: 1, checkInTokenHash: `h${eventId}`, checkInTokenEnc: `e${eventId}` } });
  const rOld = await rsvp(oldEv);
  const rNew = await rsvp(newEv);
  const iOld = await prisma.invitation.create({ data: { eventId: oldEv, patientId: pid, tokenHash: `ih-${tag}-old` } });
  const iNew = await prisma.invitation.create({ data: { eventId: newEv, patientId: pid, tokenHash: `ih-${tag}-new` } });

  const out = await clearEndedEventTokens();
  assert.ok(out.rsvps >= 1);

  const a = await prisma.rsvp.findUniqueOrThrow({ where: { id: rOld.id } });
  assert.equal(a.checkInTokenHash, null);
  assert.equal(a.checkInTokenEnc, null, "the AES copy is cleared too");
  const b = await prisma.rsvp.findUniqueOrThrow({ where: { id: rNew.id } });
  assert.ok(b.checkInTokenHash && b.checkInTokenEnc, "recent event untouched");
  assert.ok((await prisma.invitation.findUniqueOrThrow({ where: { id: iOld.id } })).tokenHash.startsWith(CLEARED_PREFIX));
  assert.equal((await prisma.invitation.findUniqueOrThrow({ where: { id: iNew.id } })).tokenHash, `ih-${tag}-new`);

  const before = (await prisma.invitation.findUniqueOrThrow({ where: { id: iOld.id } })).tokenHash;
  await clearEndedEventTokens(); // idempotent: an already-cleared value is not rewritten
  assert.equal((await prisma.invitation.findUniqueOrThrow({ where: { id: iOld.id } })).tokenHash, before);
});

test("logs: email > 1 year and audit > 3 years deleted; newer kept", async () => {
  const mkE = async (d: number) =>
    (await prisma.emailLog.create({ data: { templateType: "RSVP_REMINDER", recipient: "", subject: "", status: "sent", sentAt: ago(d) } })).id;
  const mkA = async (d: number) =>
    (await prisma.auditLog.create({ data: { action: "PATIENT_VIEWED", details: tag, createdAt: ago(d) } })).id;
  const eOld = await mkE(400), eNew = await mkE(300), aOld = await mkA(3 * 365 + 5), aNew = await mkA(3 * 365 - 30);
  emailIds.push(eOld, eNew);
  auditIds.push(aOld, aNew);
  await purgeOldLogs();
  assert.equal(await prisma.emailLog.count({ where: { id: eOld } }), 0);
  assert.equal(await prisma.emailLog.count({ where: { id: eNew } }), 1);
  assert.equal(await prisma.auditLog.count({ where: { id: aOld } }), 0);
  assert.equal(await prisma.auditLog.count({ where: { id: aNew } }), 1);
});

test("inactive households are listed, active ones are not, nothing is deleted", async () => {
  const stale = await mkPatient("stale", ago(4 * 365));
  const fresh = await mkPatient("fresh", ago(4 * 365));
  const evId = await mkEvent("recent", 20);
  await prisma.rsvp.create({ data: { eventId: evId, patientId: fresh, attendeeCount: 1, rsvpDate: ago(20) } }); // recent RSVP keeps it active
  const ids = (await listInactiveHouseholds()).map((h) => h.id);
  assert.ok(ids.includes(stale), "stale household listed");
  assert.ok(!ids.includes(fresh), "household with a recent RSVP is not listed");
  assert.equal(await prisma.patient.count({ where: { id: { in: [stale, fresh] } } }), 2, "nothing deleted");
});

test("signed pledges: deleted 7 years after leaving the board; kept before that, and while on the board", async () => {
  const yearsAgo = (years: number, days = 0) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - years); return new Date(d.getTime() - days * DAY); };
  const onBoard = await mkPatient("onboard", ago(10));
  await prisma.boardRole.create({ data: { patientId: onBoard, role: "BOARD_MEMBER_AT_LARGE", assignedBy: `${tag}@example.org` } });
  const gone = await mkPatient("gone", ago(10));
  const mk = (name: string, patientId: string | null, leftAt: Date | null) =>
    prisma.confidentialityPledge.create({ data: { patientId, leftAt, version: "2", language: "en", signedName: name, personName: `${name} ${tag}` } });
  const due = await mk("due", null, yearsAgo(7, 1));
  const dueLinked = await mk("duelinked", gone, yearsAgo(7, 1));
  const notYet = await mk("notyet", null, yearsAgo(7, -2));
  const undated = await mk("undated", null, null);
  const returned = await mk("returned", onBoard, yearsAgo(8));
  const serving = await mk("serving", onBoard, null);

  const now = new Date();
  const out = await purgeOldPledges(now);
  assert.ok(out.pledges >= 2 && out.pledgesDated >= 1);
  const left = new Map((await prisma.confidentialityPledge.findMany({ where: { personName: { contains: tag } } })).map((p) => [p.id, p.leftAt]));
  assert.deepEqual([due, dueLinked].map((p) => left.has(p.id)), [false, false], "past 7 years: deleted");
  assert.deepEqual([notYet, returned, serving].map((p) => left.has(p.id)), [true, true, true]);
  assert.equal(left.get(undated.id)?.getTime(), now.getTime(), "record gone, no date: counted from today");
  assert.equal(left.get(serving.id), null);
});
