/**
 * What changed between two menu versions. PURE. Options are matched by id, so one that changes place is "moved", not
 * removed and added.
 */
import type { MenuDefinition, MenuOption } from "./definition";

export interface FieldChange {
  /** "type", or a path such as "en.menuText" or "es.screen.en". */
  field: string;
  /** null: the field did not exist. */
  before: string | null;
  after: string | null;
}
export interface OptionDiff {
  id: string;
  status: "added" | "removed" | "changed" | "unchanged";
  /** The key before and after; null when it was not there. */
  from: number | null;
  to: number | null;
  moved: boolean;
  /** Empty for an added or removed option: show the whole option. */
  fields: FieldChange[];
}
export interface MenuDiff {
  /** The new menu's options in key order, then the removed ones. */
  options: OptionDiff[];
  same: boolean;
}

function flatten(value: object, prefix = "", out = new Map<string, string>()): Map<string, string> {
  for (const [key, v] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof v === "string") out.set(path, v);
    else if (v && typeof v === "object") flatten(v, path, out);
  }
  return out;
}

function fieldChanges(before: MenuOption, after: MenuOption): FieldChange[] {
  const a = flatten(before), b = flatten(after);
  return Array.from(new Set([...Array.from(a.keys()), ...Array.from(b.keys())]))
    .filter((field) => field !== "id" && a.get(field) !== b.get(field))
    .map((field) => ({ field, before: a.get(field) ?? null, after: b.get(field) ?? null }));
}

export function diffMenus(before: MenuDefinition, after: MenuDefinition): MenuDiff {
  const old = new Map(before.options.map((o, i) => [o.id, { option: o, key: i + 1 }]));
  const options: OptionDiff[] = after.options.map((option, i) => {
    const was = old.get(option.id), to = i + 1;
    if (!was) return { id: option.id, status: "added", from: null, to, moved: false, fields: [] };
    const fields = fieldChanges(was.option, option), moved = was.key !== to;
    return { id: option.id, status: fields.length || moved ? "changed" : "unchanged", from: was.key, to, moved, fields };
  });
  const kept = new Set(after.options.map((o) => o.id));
  before.options.forEach((o, i) => {
    if (!kept.has(o.id)) options.push({ id: o.id, status: "removed", from: i + 1, to: null, moved: false, fields: [] });
  });
  return { options, same: options.every((o) => o.status === "unchanged") };
}
