/**
 * Who may do what to an event. PURE (the forms use it too).
 *
 *   canEditEvents    creates events (always as drafts), edits the details of draft and published ones, deletes a draft
 *                    nobody has answered or been invited to. Never sees or changes targeting, never changes status.
 *   canTargetEvents  (President, Vice President) status (publish, unpublish, cancel), targeting, matching, any delete.
 *
 * The pages and routes behind editing ask for canEditEvents; canTargetEvents adds to it.
 */
import type { Permission } from "@/lib/permission-catalog";

export interface EventRights { edit: boolean; target: boolean }
export const eventRights = (can: (p: Permission) => boolean): EventRights => ({ edit: can("canEditEvents"), target: can("canTargetEvents") });

/** Who an event is for. Sent to, and accepted from, canTargetEvents only. */
export const TARGETING_FIELDS = ["targetConditions", "targetAgeGroups", "targetAudience", "allowUninvitedRequests"] as const;

/** What the server reads from a create or edit request: without canTargetEvents, status and targeting are dropped. */
export function acceptedInput<T extends Record<string, unknown>>(rights: EventRights, body: T): T {
  if (rights.target) return body;
  const dropped: readonly string[] = [...TARGETING_FIELDS, "status"];
  return Object.fromEntries(Object.entries(body).filter(([k]) => !dropped.includes(k))) as T;
}

type Stripped<T> = Omit<T, (typeof TARGETING_FIELDS)[number] | "targeting">;
/** An event row with nothing about who it is for. */
export function withoutTargeting<T extends object>(event: T): Stripped<T> {
  const dropped: readonly string[] = [...TARGETING_FIELDS, "targeting"];
  return Object.fromEntries(Object.entries(event).filter(([k]) => !dropped.includes(k))) as Stripped<T>;
}

/** Without canTargetEvents, only draft and published events can be edited (not cancelled or completed ones). */
export const editorMayEdit = (status: string) => status === "draft" || status === "published";

/** What must all be zero for a draft to be deleted without canTargetEvents. Cancelled RSVPs count too. */
export const DELETE_BLOCKERS = { rsvps: true, checkIns: true, invitations: true, rsvpRequests: true } as const;
export const isUnusedDraft = (e: { status: string; _count: Record<keyof typeof DELETE_BLOCKERS, number> }) =>
  e.status === "draft" && (Object.keys(DELETE_BLOCKERS) as (keyof typeof DELETE_BLOCKERS)[]).every((k) => e._count[k] === 0);
