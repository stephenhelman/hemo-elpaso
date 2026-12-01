/**
 * Who may decide on a menu version. PURE. Used when approval is built; the database also refuses a self-approval
 * (constraint phone_menu_not_own).
 *
 * Approval is the President's. Nobody approves their own draft. A President who also holds Vice President is refused:
 * the Vice President is the person behind the admin account, which writes the drafts. The permission matrix cannot
 * change any of this.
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

/** Approve or reject. */
export function mayDecide(who: Decider, version: VersionFacts): "ok" | DecideError {
  const holds = (role: string) => who.boardRoles.some((r) => r.active && r.role === role);
  if (who.isSettingsAdmin || !holds("PRESIDENT")) return "not_president";
  if (holds("VICE_PRESIDENT")) return "stands_behind_admin";
  if (version.status !== "submitted") return "not_submitted";
  if ([version.createdById, version.editedById, version.submittedById].includes(who.id)) return "own_draft";
  return "ok";
}
