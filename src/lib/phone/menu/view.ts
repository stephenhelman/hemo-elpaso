/** What the Phone menu pages are given. Numbers leave the server MASKED, and test tokens never. */
import { prisma } from "@/lib/db";
import { hoepNumber, twilioConfig } from "@/lib/twilio/config";
import { maskNumber, resolveTwilioMode, type TwilioMode } from "@/lib/twilio/mode";
import { parseRouting, type Hours } from "../definitions";
import { boardPeople } from "../store";
import { readTestNumber } from "../test-number";
import { memberFactsMany, readSettings } from "../members";
import { ringGaps, ringNumber, type Gap } from "../eligibility";
import { readBackups } from "./backups";
import { MENU_LANGS, checkMenu, type MenuDefinition, type MenuLang, type MenuOption } from "./definition";
import { ringTargets, rollbackTarget } from "./approval";
import { diffMenus, type FieldChange } from "./diff";
import { mayDecide, type Decider } from "./rules";
import { approvedPreLaunch, menuLaunched, type Launched } from "./launch";
import { inheritedFrom, lineDestination, lineSettings, type LineProblem, type LineSettings, type LineSource } from "./lines";
import { ringOptions } from "./line-service";
import { ownerFacts } from "./owners";
import { menuScript, openingScript, type OptionScript, type Spoken } from "./script";
import { currentMenu, readLineSources } from "./store";
import { lineGaps, type TargetGap } from "./targets";
import { capturedCounts } from "./test-call";

export interface LineView {
  /** Null when there is no such number, or its owner left the board. */
  owner: string | null;
  masked: string | null;
  dutySource: LineSource;
  hours: Hours;
  hoursSource: LineSource;
  hoursReadable: boolean;
  /** Why this line would ring nobody at any hour; null if it would ring during its hours. */
  problem: LineProblem | null;
}
export interface VersionSummary {
  id: string;
  number: number;
  status: string;
  origin: string;
  /** When it was approved, rejected or discarded, otherwise when it was started. */
  date: string;
  /** Who approved, rejected or discarded it (a rollback: who rolled back); null for version 1 and for a draft. */
  by: string | null;
  /** A rollback: the number of the version whose menu it holds. */
  restored: number | null;
  /** Why it was rejected. Only given to the settings account. */
  reason: string | null;
  /** The Vice President approved it before launch. */
  preLaunchVp: boolean;
}
export interface MenuPageView {
  version: { id: string; number: number; origin: string; approvedAt: string; by: string | null; restored: number | null; preLaunchVp: boolean } | null;
  /** A version exists but its definition can't be read. */
  damaged: boolean;
  opening: Spoken[];
  /** One entry per language, options in key order. `line` is set for ring groups only. */
  sides: { lang: MenuLang; options: (OptionScript & { line: LineView | null })[] }[];
  /** The open draft, if there is one. "submitted": waiting for the President. */
  draft: { id: string; number: number; status: "draft" | "submitted"; tested: boolean; submittedBy: string | null } | null;
  /** Going back one version, for those who may: the version it would restore, and whether any of its ring lines would ring nobody now. */
  rollback: { currentId: string; toNumber: number; nobody: boolean } | null;
  /** Every version except the open draft, newest first. */
  history: VersionSummary[];
}

async function versions() {
  return prisma.phoneMenuVersion.findMany({
    orderBy: { number: "desc" },
    select: {
      id: true, number: true, status: true, origin: true, revision: true, testedRevision: true, testedAt: true, testedById: true, createdAt: true, createdById: true, editedById: true,
      submittedById: true, submittedAt: true, approvedAt: true, approvedById: true, discardedAt: true, discardedById: true, rejectedAt: true, rejectedById: true, rejectedReason: true,
      restoredFromId: true, definition: true,
    },
  });
}

/** Names of people by id, including people who have left the board. "—" for one that no longer exists. */
async function namesOf(ids: readonly (string | null)[]): Promise<Map<string, string>> {
  const wanted = Array.from(new Set(ids.filter((i): i is string => !!i)));
  const rows = wanted.length ? await prisma.patient.findMany({ where: { id: { in: wanted } }, select: { id: true, email: true, contactProfile: { select: { firstName: true, lastName: true } } } }) : [];
  return new Map(wanted.map((id) => {
    const p = rows.find((r) => r.id === id);
    return [id, `${p?.contactProfile?.firstName ?? ""} ${p?.contactProfile?.lastName ?? ""}`.trim() || p?.email || "—"];
  }));
}
const isOpen = (status: string) => status === "draft" || status === "submitted";

/** `who`: the settings account sees why a draft was rejected; the President and Vice President see the rollback. */
export async function menuPageView(now = new Date(), who: { settings?: boolean; rollback?: boolean } = {}): Promise<MenuPageView> {
  const [current, sources, people, rows] = await Promise.all([currentMenu(), readLineSources(), boardPeople(), versions()]);
  const names = await namesOf(rows.flatMap((r) => [r.approvedById, r.rejectedById, r.discardedById, r.submittedById]));
  const numberOf = new Map(rows.map((r) => [r.id, r.number]));
  const marked = await approvedPreLaunch(rows.filter((r) => r.status === "approved").map((r) => r.id));
  const byOf = (r: (typeof rows)[number]) => names.get((r.approvedById ?? r.rejectedById ?? r.discardedById) as string) ?? null;
  const target = who.rollback && current ? await rollbackTarget(current.id) : null;
  const restoredMenu = target ? rows.find((r) => r.id === target.id)?.definition : null;
  const restored = restoredMenu ? checkMenu(restoredMenu, "complete") : null;
  const row = current ? rows.find((r) => r.id === current.id) : null;
  const routing = parseRouting(sources.routing);
  const boardIds = new Set(people.map((p) => p.id));
  const hoep = hoepNumber();

  const lineView = (optionId: string, lang: MenuLang): LineView => {
    const line = lineSettings(sources, optionId, lang);
    const n = routing.numbers.find((x) => x.id === line.numberId);
    const to = lineDestination(line, routing, boardIds, now, hoep);
    return {
      owner: people.find((p) => p.id === n?.ownerId)?.name ?? null,
      masked: n ? maskNumber(n.number) : null,
      dutySource: line.dutySource, hours: line.hours, hoursSource: line.hoursSource, hoursReadable: line.hoursReadable,
      problem: to.ring || to.reason === "closed" ? null : to.reason,
    };
  };

  const menu = current?.menu ?? null;
  const open = rows.find((r) => isOpen(r.status));
  return {
    version: current
      ? { id: current.id, number: current.number, origin: current.origin, approvedAt: current.approvedAt.toISOString(), by: row ? byOf(row) : null, restored: row?.restoredFromId ? numberOf.get(row.restoredFromId) ?? null : null, preLaunchVp: marked.has(current.id) }
      : null,
    rollback: current && target && restored?.ok ? { currentId: current.id, toNumber: target.number, nobody: (await ringTargets(restored.menu)).length > 0 } : null,
    damaged: !!current && !menu,
    opening: openingScript(),
    sides: menu
      ? MENU_LANGS.map((lang) => ({
          lang,
          options: menuScript(menu, lang).map((o) => ({ ...o, line: o.outcome.type === "ring" ? lineView(o.id, lang) : null })),
        }))
      : [],
    draft: open ? { id: open.id, number: open.number, status: open.status === "submitted" ? "submitted" : "draft", tested: open.testedRevision === open.revision, submittedBy: open.submittedById ? names.get(open.submittedById) ?? null : null } : null,
    history: rows.filter((r) => !isOpen(r.status)).map((r) => ({
      id: r.id, number: r.number, status: r.status, origin: r.origin, date: (r.approvedAt ?? r.discardedAt ?? r.rejectedAt ?? r.createdAt).toISOString(),
      by: byOf(r), restored: r.restoredFromId ? numberOf.get(r.restoredFromId) ?? null : null, reason: who.settings && r.status === "rejected" ? r.rejectedReason : null, preLaunchVp: marked.has(r.id),
    })),
  };
}

// ── the editing page (the settings admin account) ─────────────────────────────────────────────────────────────

export interface DutyChoice {
  id: string;
  owner: string | null;
  masked: string;
  verified: boolean;
  onBoard: boolean;
  pledged: boolean;
  speaksEn: boolean;
  speaksEs: boolean;
}
/** A board member who could be a backup. The number is the one they are rung on as a backup, masked. */
export interface BackupChoice { id: string; name: string; speaksEn: boolean; speaksEs: boolean; masked: string | null }
/** One listed backup, as the editor shows it. `gaps` are why they would not ring right now (warnings only). */
export interface BackupItem { id: string; name: string; onBoard: boolean; speaks: boolean; masked: string | null; gaps: Gap[]; isDuty: boolean }
export interface LineEdit {
  optionId: string;
  label: { en: string; es: string };
  language: MenuLang;
  inCurrent: boolean;
  inDraft: boolean;
  /** Follows today's menu while it has no setting of its own. */
  inheritable: boolean;
  settings: LineSettings;
  gaps: TargetGap[];
  backups: { items: BackupItem[]; damaged: boolean; dutyOwnerId: string | null };
}
export interface EditView {
  draft: {
    id: string;
    number: number;
    revision: number;
    /** Waiting for the President: it can't be edited, only withdrawn. */
    submitted: boolean;
    /** Null: the stored draft can't be read. */
    definition: MenuDefinition | null;
    /** When a test call heard THIS revision; null: not since the last save. */
    testedAt: string | null;
  } | null;
  /** The version a new draft starts from. */
  currentId: string | null;
  lines: LineEdit[];
  numbers: DutyChoice[];
  /** Everyone on the board, for the backup lists. */
  people: BackupChoice[];
  testNumber: { id: string; masked: string; verified: boolean; mine: boolean } | null;
  mode: TwilioMode;
  configured: boolean;
  /** Test mode counts as tested, and the test number need not be verified. */
  capturedCounts: boolean;
}

export async function menuEditView(actorId: string): Promise<EditView> {
  const [current, sources, rows, options, testNumber] = await Promise.all([currentMenu(), readLineSources(), versions(), ringOptions(), readTestNumber()]);
  const routing = parseRouting(sources.routing);
  const { people, ownerOf } = await ownerFacts(routing.numbers.map((n) => n.ownerId));
  const hoep = hoepNumber();
  const now = new Date();
  const boardIds = new Set(people.map((p) => p.id));
  const listed = Array.from(options.keys()).flatMap((id) => MENU_LANGS.flatMap((l) => readBackups(sources.backups, id, l).ids));
  const members = await memberFactsMany([...people.map((p) => p.id), ...listed], routing, boardIds);
  const ringMask = (id: string) => {
    const m = members.get(id);
    const n = m ? ringNumber(routing, id, m.ringNumberId, hoep) : null;
    return n ? maskNumber(n.number) : null;
  };
  const open = rows.find((r) => r.status === "draft" || r.status === "submitted");
  const checked = open ? checkMenu(open.definition, "draft") : null;
  let configured = true;
  try { twilioConfig(); } catch { configured = false; }
  return {
    draft: open
      ? { id: open.id, number: open.number, revision: open.revision, submitted: open.status === "submitted", definition: checked?.ok ? checked.menu : null, testedAt: open.testedRevision === open.revision ? open.testedAt?.toISOString() ?? null : null }
      : null,
    currentId: current?.id ?? null,
    lines: Array.from(options).flatMap(([optionId, o]) => MENU_LANGS.map((language) => {
      const settings = lineSettings(sources, optionId, language);
      const stored = readBackups(sources.backups, optionId, language);
      const dutyOwner = routing.numbers.find((n) => n.id === settings.numberId)?.ownerId ?? null;
      const items: BackupItem[] = stored.ids.map((id) => {
        const m = members.get(id);
        return {
          id, name: people.find((p) => p.id === id)?.name ?? "—", onBoard: boardIds.has(id), speaks: !!m && (language === "es" ? m.facts.speaksEs : m.facts.speaksEn),
          masked: ringMask(id), gaps: m ? ringGaps(m.facts, now) : ["not_board"], isDuty: id === dutyOwner,
        };
      });
      return { optionId, label: o.label, language, inCurrent: o.inCurrent, inDraft: o.inDraft, inheritable: !!inheritedFrom(optionId, language), settings, gaps: lineGaps(settings, routing, ownerOf, language, hoep), backups: { items, damaged: stored.damaged, dutyOwnerId: dutyOwner } };
    })),
    numbers: routing.numbers.filter((n) => n.number !== hoep).map((n) => {
      const owner = ownerOf(n.ownerId);
      return { id: n.id, owner: people.find((p) => p.id === n.ownerId)?.name ?? null, masked: maskNumber(n.number), verified: !!n.verifiedAt, ...owner };
    }),
    people: people.map((p) => ({ id: p.id, name: p.name, speaksEn: !!members.get(p.id)?.facts.speaksEn, speaksEs: !!members.get(p.id)?.facts.speaksEs, masked: ringMask(p.id) })),
    testNumber: testNumber ? { id: testNumber.id, masked: maskNumber(testNumber.number), verified: !!testNumber.verifiedAt, mine: testNumber.ownerId === actorId } : null,
    mode: resolveTwilioMode(process.env),
    configured,
    capturedCounts: capturedCounts(),
  };
}

// ── the review page (the President; before launch also the Vice President) ───────────────────────────────────────────────────────────────────────────────

export interface ReviewLine {
  language: MenuLang;
  /** Null: nobody is assigned. */
  owner: string | null;
  masked: string | null;
  gaps: TargetGap[];
  /** Information only, never a requirement: the owner's own "available for calls" switch and personal hours. */
  available: boolean | null;
  personalHours: Hours;
}
export interface ReviewOption {
  id: string;
  status: "added" | "removed" | "changed" | "unchanged";
  from: number | null;
  to: number | null;
  moved: boolean;
  /** The option as it is now and as it will be, or null when it did not exist. */
  before: MenuOption | null;
  after: MenuOption | null;
  fields: FieldChange[];
  /** Ring options of the draft: who would answer each side. */
  lines: ReviewLine[];
}
export interface ReviewView {
  /** The version the draft would replace. Null: there is none, or it can't be read. */
  current: { id: string; number: number; preLaunchVp: boolean } | null;
  /** The New phone menu switch has never been on: the Vice President may decide too. */
  preLaunch: boolean;
  draft: {
    id: string;
    number: number;
    revision: number;
    submittedBy: string | null;
    submittedAt: string | null;
    testedAt: string | null;
    testedBy: string | null;
    createdBy: string | null;
    /** Null: the draft can't be read. */
    definition: MenuDefinition | null;
  } | null;
  summary: { added: number; removed: number; moved: number; changed: number };
  options: ReviewOption[];
  /** The full spoken script of the draft in both languages, including each option's own voicemail greeting and the standard notices. */
  opening: Spoken[];
  sides: { lang: MenuLang; options: OptionScript[] }[];
  /** Why this person may not decide it, or "ok". */
  decide: ReturnType<typeof mayDecide>;
  /** Ring lines that would fail the check on approval. */
  blocked: number;
}

export async function menuReviewView(who: Decider, launched: Launched = menuLaunched): Promise<ReviewView> {
  const [current, sources, rows, isLaunched] = await Promise.all([currentMenu(), readLineSources(), versions(), launched()]);
  const preLaunch = !isLaunched;
  const marked = current ? await approvedPreLaunch([current.id]) : new Set<string>();
  const open = rows.find((r) => r.status === "submitted");
  const base: ReviewView = { current: current ? { id: current.id, number: current.number, preLaunchVp: marked.has(current.id) } : null, preLaunch, draft: null, summary: { added: 0, removed: 0, moved: 0, changed: 0 }, options: [], opening: openingScript(), sides: [], decide: "not_submitted", blocked: 0 };
  if (!open) return base;
  const names = await namesOf([open.submittedById, open.testedById, open.createdById]);
  const checked = checkMenu(open.definition, "complete");
  const draft = {
    id: open.id, number: open.number, revision: open.revision,
    submittedBy: open.submittedById ? names.get(open.submittedById) ?? null : null, submittedAt: open.submittedAt?.toISOString() ?? null,
    testedAt: open.testedRevision === open.revision ? open.testedAt?.toISOString() ?? null : null,
    testedBy: open.testedRevision === open.revision && open.testedById ? names.get(open.testedById) ?? null : null,
    createdBy: open.createdById ? names.get(open.createdById) ?? null : null,
    definition: checked.ok ? checked.menu : null,
  };
  const decide = mayDecide(who, { status: open.status, createdById: open.createdById, editedById: open.editedById, submittedById: open.submittedById }, { preLaunch });
  if (!checked.ok) return { ...base, draft, decide };

  const routing = parseRouting(sources.routing);
  const { ownerOf, people } = await ownerFacts(routing.numbers.map((n) => n.ownerId));
  const members = await prisma.phoneMember.findMany({ where: { patientId: { in: Array.from(new Set(routing.numbers.map((n) => n.ownerId))) } } });
  const hoep = hoepNumber();
  const was = new Map((current?.menu?.options ?? []).map((o) => [o.id, o]));
  const diff = diffMenus(current?.menu ?? { schema: 1, options: [] }, checked.menu);
  const linesOf = (option: MenuOption): ReviewLine[] => option.type !== "ring" ? [] : MENU_LANGS.map((language) => {
    const line = lineSettings(sources, option.id, language);
    const n = routing.numbers.find((x) => x.id === line.numberId);
    const member = n ? readSettings(members.find((m) => m.patientId === n.ownerId) ?? null) : null;
    return {
      language, owner: people.find((p) => p.id === n?.ownerId)?.name ?? null, masked: n ? maskNumber(n.number) : null,
      gaps: lineGaps(line, routing, ownerOf, language, hoep), available: member ? member.available : null, personalHours: member?.hours ?? null,
    };
  });
  const options: ReviewOption[] = diff.options.map((d) => {
    const after = checked.menu.options.find((o) => o.id === d.id) ?? null;
    return { id: d.id, status: d.status, from: d.from, to: d.to, moved: d.moved, before: was.get(d.id) ?? null, after, fields: d.fields, lines: after ? linesOf(after) : [] };
  });
  return {
    ...base, draft, decide, options,
    summary: {
      added: options.filter((o) => o.status === "added").length, removed: options.filter((o) => o.status === "removed").length,
      moved: options.filter((o) => o.moved).length, changed: options.filter((o) => o.status === "changed" && o.fields.length > 0).length,
    },
    sides: MENU_LANGS.map((lang) => ({ lang, options: menuScript(checked.menu, lang) })),
    blocked: options.reduce((n, o) => n + o.lines.filter((l) => l.gaps.length > 0).length, 0),
  };
}
