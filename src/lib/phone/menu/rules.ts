/**
 * Who may decide on a menu version. PURE. Used when approval is built; the database also refuses a self-approval
 * (constraint phone_menu_not_own).
 *
 * Approval is the President's. Nobody approves their own draft. A President who also holds Vice President is refused:
 * the Vice President is the person behind the admin account, which writes the drafts. The permission matrix cannot
 * change any of this.
 *
 * PRE-LAUNCH EXCEPTION: while the New phone menu switch has never been turned on (./launch.ts), whoever holds Vice
 * President may approve or reject too. The settings account still may not, and nobody decides a draft they created,
 * edited or submitted as that same record. The first switch-on ends it.
 */
export interface Decider {
  id: string;
  isSettingsAdmin: boolean;
  boardRoles: readonly { role: string; active: boolean }[];
}
export interface VersionFacts {
  status: string;
  createdById: string | null;
  editedById: string | null;
  submittedById: string | null;
}
export type DecideError = "not_president" | "stands_behind_admin" | "not_submitted" | "own_draft";

const holds = (who: Decider, role: string) => who.boardRoles.some((r) => r.active && r.role === role);

/** This person is deciding as Vice President, which only the pre-launch exception allows. */
export const underException = (who: Decider, preLaunch: boolean): boolean => preLaunch && !who.isSettingsAdmin && holds(who, "VICE_PRESIDENT");

/** Who is let in to the review page and the approve and reject routes. `can`: the matrix permission canApprovePhoneMenu. */
export const mayReview = (who: Decider & { can: (permission: "canApprovePhoneMenu") => boolean }, preLaunch: boolean): boolean =>
  who.can("canApprovePhoneMenu") || underException(who, preLaunch);

/** Approve or reject. */
export function mayDecide(who: Decider, version: VersionFacts, { preLaunch }: { preLaunch: boolean }): "ok" | DecideError {
  if (!underException(who, preLaunch)) {
    if (who.isSettingsAdmin || !holds(who, "PRESIDENT")) return "not_president";
    if (holds(who, "VICE_PRESIDENT")) return "stands_behind_admin";
  }
  if (version.status !== "submitted") return "not_submitted";
  if ([version.createdById, version.editedById, version.submittedById].includes(who.id)) return "own_draft";
  return "ok";
}

/** The columns that say which version a version replaced or restored. */
export interface Lineage { id: string; origin: string; replacedId: string | null; restoredFromId: string | null }

/**
 * The version a rollback goes back to. A rollback row stands for the version it restored, so repeated rollbacks walk
 * further back instead of toggling between two. Version 1, and anything with no earlier version, has none.
 * Rows that don't link up (or loop) give null.
 */
export function previousOf(rows: ReadonlyMap<string, Lineage>, id: string): string | null {
  const seen = new Set<string>();
  let at = rows.get(id);
  while (at && !seen.has(at.id)) {
    seen.add(at.id);
    if (at.origin !== "rollback") return at.replacedId && rows.has(at.replacedId) ? at.replacedId : null;
    at = at.restoredFromId ? rows.get(at.restoredFromId) : undefined;
  }
  return null;
}
