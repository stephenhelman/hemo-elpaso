/**
 * The "New phone menu" switch's rules. PURE (no DB, no Next): unit-tested in scripts/check-phone-v2.ts.
 *
 * One app_settings row, key "phone.menu_v2": { on: boolean, setById: patient id | null, setAt: ISO instant }. It is NOT a
 * feature toggle: it has no policy text (the policy already says calls may ring several board members in turn) and so it
 * is not in lib/features/registry.ts. Only the settings account (canManagePhoneRouting) changes it.
 *
 * No row is OFF. A row that is not exactly this shape is DAMAGED, and damaged counts as OFF: the line then plays today's
 * fixed menu, which always works.
 */
export const MENU_V2_KEY = "phone.menu_v2";

export interface MenuV2Row { on: boolean; setById: string | null; setAt: string }
export type MenuV2State =
  | { state: "off"; setAt: Date | null; setById: string | null }
  | { state: "on"; setAt: Date; setById: string | null }
  | { state: "damaged" };

const isInstant = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v;

export const menuV2Row = (on: boolean, setById: string | null, now: Date): MenuV2Row => ({ on, setById, setAt: now.toISOString() });

export function readMenuV2(raw: unknown): MenuV2State {
  if (raw === undefined || raw === null) return { state: "off", setAt: null, setById: null };
  if (typeof raw !== "object" || Array.isArray(raw)) return { state: "damaged" };
  const { on, setById, setAt } = raw as Record<string, unknown>;
  if (typeof on !== "boolean" || !isInstant(setAt) || !(setById === null || typeof setById === "string")) return { state: "damaged" };
  return on ? { state: "on", setAt: new Date(setAt), setById } : { state: "off", setAt: new Date(setAt), setById };
}
