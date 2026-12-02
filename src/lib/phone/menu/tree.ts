/**
 * Where an option lives in a menu, and the ONE way the call flow finds one. PURE.
 *
 * A PATH is the keys pressed to reach a menu: [] is the top menu, [2] is the menu under key 2. In the URLs of a call it is
 * `k`, written "2" or "2.1" (keys 1-9, at most MAX_DEPTH of them); an option is named by its id, `o`.
 *
 * Today a menu is FLAT: options sit at the top and none has anything under it, so the only path that leads anywhere is [],
 * and optionAt() finds an option only from there. Nothing about submenus is built. When they are, this is the only file
 * whose answers change: every lookup on a call goes through it (check:phone-v2 reads the call flow to be sure), so no
 * other code assumes "key N is options[N - 1]".
 */
import type { MenuDefinition, MenuOption } from "./definition";

export type Path = readonly number[];
export const MAX_DEPTH = 4;
const PATH = /^[1-9](\.[1-9]){0,3}$/;

/** Absent or "" is the top menu. Anything else must be well formed, or null (the caller treats the request as stale). */
export function parsePath(v: string | null | undefined): Path | null {
  if (v === null || v === undefined || v === "") return [];
  return PATH.test(v) ? v.split(".").map(Number) : null;
}
export const formatPath = (p: Path): string => p.join(".");

/** The options a caller hears at this path, in key order, or null when there is no such menu. */
export function optionsAt(menu: MenuDefinition, path: Path): readonly MenuOption[] | null {
  return path.length === 0 ? menu.options : null;
}

/** The option reached by pressing `key` at `path` (1-9), or null (not one of the choices). */
export function optionAt(menu: MenuDefinition, path: Path, key: number): MenuOption | null {
  const here = optionsAt(menu, path);
  return here && Number.isInteger(key) && key >= 1 ? here[key - 1] ?? null : null;
}

/** An option by its id, wherever it is in the menu. */
export const findOption = (menu: MenuDefinition, id: string): MenuOption | null => menu.options.find((o) => o.id === id) ?? null;
