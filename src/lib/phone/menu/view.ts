/** What the Phone menu pages are given. Numbers leave the server MASKED, and test tokens never. */
import { prisma } from "@/lib/db";
import { hoepNumber, twilioConfig } from "@/lib/twilio/config";
import { maskNumber, resolveTwilioMode, type TwilioMode } from "@/lib/twilio/mode";
import { parseRouting, type Hours } from "../definitions";
import { boardPeople } from "../store";
import { readTestNumber } from "../test-number";
import { MENU_LANGS, checkMenu, type MenuDefinition, type MenuLang } from "./definition";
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
  /** When it was approved or discarded, otherwise when it was started. */
  date: string;
}
export interface MenuPageView {
  version: { number: number; origin: string; approvedAt: string } | null;
  /** A version exists but its definition can't be read. */
  damaged: boolean;
  opening: Spoken[];
  /** One entry per language, options in key order. `line` is set for ring groups only. */
  sides: { lang: MenuLang; options: (OptionScript & { line: LineView | null })[] }[];
  /** The open draft, if there is one. */
  draft: { id: string; number: number; tested: boolean } | null;
  /** Every version except the open draft, newest first. */
  history: VersionSummary[];
}

async function versions() {
  return prisma.phoneMenuVersion.findMany({
    orderBy: { number: "desc" },
    select: { id: true, number: true, status: true, origin: true, revision: true, testedRevision: true, testedAt: true, createdAt: true, approvedAt: true, discardedAt: true, rejectedAt: true, definition: true },
  });
}
const isOpen = (status: string) => status === "draft" || status === "submitted";

export async function menuPageView(now = new Date()): Promise<MenuPageView> {
  const [current, sources, people, rows] = await Promise.all([currentMenu(), readLineSources(), boardPeople(), versions()]);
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
    version: current ? { number: current.number, origin: current.origin, approvedAt: current.approvedAt.toISOString() } : null,
    damaged: !!current && !menu,
    opening: openingScript(),
    sides: menu
      ? MENU_LANGS.map((lang) => ({
          lang,
          options: menuScript(menu, lang).map((o) => ({ ...o, line: o.outcome.type === "ring" ? lineView(o.id, lang) : null })),
        }))
      : [],
    draft: open ? { id: open.id, number: open.number, tested: open.testedRevision === open.revision } : null,
    history: rows.filter((r) => !isOpen(r.status)).map((r) => ({
      id: r.id, number: r.number, status: r.status, origin: r.origin, date: (r.approvedAt ?? r.discardedAt ?? r.rejectedAt ?? r.createdAt).toISOString(),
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
}
export interface EditView {
  draft: {
    id: string;
    number: number;
    revision: number;
    /** Null: the stored draft can't be read. */
    definition: MenuDefinition | null;
    /** When a test call heard THIS revision; null: not since the last save. */
    testedAt: string | null;
  } | null;
  /** The version a new draft starts from. */
  currentId: string | null;
  lines: LineEdit[];
  numbers: DutyChoice[];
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
  const open = rows.find((r) => r.status === "draft");
  const checked = open ? checkMenu(open.definition, "draft") : null;
  let configured = true;
  try { twilioConfig(); } catch { configured = false; }
  return {
    draft: open
      ? { id: open.id, number: open.number, revision: open.revision, definition: checked?.ok ? checked.menu : null, testedAt: open.testedRevision === open.revision ? open.testedAt?.toISOString() ?? null : null }
      : null,
    currentId: current?.id ?? null,
    lines: Array.from(options).flatMap(([optionId, o]) => MENU_LANGS.map((language) => {
      const settings = lineSettings(sources, optionId, language);
      return { optionId, label: o.label, language, inCurrent: o.inCurrent, inDraft: o.inDraft, inheritable: !!inheritedFrom(optionId, language), settings, gaps: lineGaps(settings, routing, ownerOf, language, hoep) };
    })),
    numbers: routing.numbers.filter((n) => n.number !== hoep).map((n) => {
      const owner = ownerOf(n.ownerId);
      return { id: n.id, owner: people.find((p) => p.id === n.ownerId)?.name ?? null, masked: maskNumber(n.number), verified: !!n.verifiedAt, ...owner };
    }),
    testNumber: testNumber ? { id: testNumber.id, masked: maskNumber(testNumber.number), verified: !!testNumber.verifiedAt, mine: testNumber.ownerId === actorId } : null,
    mode: resolveTwilioMode(process.env),
    configured,
    capturedCounts: capturedCounts(),
  };
}
