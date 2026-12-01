/** What the read-only Phone menu page is given. Numbers leave the server MASKED. */
import { hoepNumber } from "@/lib/twilio/config";
import { maskNumber } from "@/lib/twilio/mode";
import { parseRouting, type Hours } from "../definitions";
import { boardPeople } from "../store";
import { MENU_LANGS, type MenuLang } from "./definition";
import { lineDestination, lineSettings, type LineProblem, type LineSource } from "./lines";
import { menuScript, openingScript, type OptionScript, type Spoken } from "./script";
import { currentMenu, readLineSources } from "./store";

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
export interface MenuPageView {
  version: { number: number; origin: string; approvedAt: string } | null;
  /** A version exists but its definition can't be read. */
  damaged: boolean;
  opening: Spoken[];
  /** One entry per language, options in key order. `line` is set for ring groups only. */
  sides: { lang: MenuLang; options: (OptionScript & { line: LineView | null })[] }[];
}

export async function menuPageView(now = new Date()): Promise<MenuPageView> {
  const [current, sources, people] = await Promise.all([currentMenu(), readLineSources(), boardPeople()]);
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
  };
}
