/**
 * Every address on the mail domain that belongs to a role, a group or the system, never to a person.
 * The ONE list: email routing, the board page and the "record email" rule all read it. PURE (no DB, no Next, no env).
 *
 * A board record can't be saved with one of these (lib/identity/admin.ts, lib/board/assign.ts, the merge, the bootstrap
 * scripts). The settings-only account (Patient.role "admin") keeps admin@. Aliases that exist only in Google Workspace
 * are not known here: add them to SYSTEM_LOCALS.
 */
import type { BoardRoleType } from "@prisma/client";
import { isOrgEmail, normalizeEmail } from "./rules";

/** Mailboxes email routing offers (lib/email-routing/definitions.ts). */
export const ROLE_LOCALS = ["president", "vicepresident", "secretary", "treasurer", "info", "events", "privacy", "admin"] as const;
/** System senders and aliases that are never a routing choice. */
export const SYSTEM_LOCALS = ["noreply", "no-reply", "signin", "sign-in"] as const;
/** Suggested send-as mailbox per board role (the board page). Typed, so a new role must be listed. */
export const SEND_AS_LOCALS: Record<BoardRoleType, string | null> = {
  PRESIDENT: "president",
  VICE_PRESIDENT: "vicepresident",
  TREASURER: "treasurer",
  SECRETARY: "secretary",
  EVENTS_COORDINATOR: "events",
  SPONSOR_LIAISON: "sponsors",
  COMMUNICATIONS_LEAD: "communications",
  YOUTH_COORDINATOR: null,
  VOLUNTEER_COORDINATOR: null,
  FUNDRAISING_COORDINATOR: null,
  BOARD_MEMBER_AT_LARGE: null,
};
/** The mailbox named after a role's title, e.g. YOUTH_COORDINATOR -> "youthcoordinator" (the onboarding email's default). */
export const titleLocal = (role: string) => role.toLowerCase().replace(/_/g, "");

const RESERVED = new Set<string>([
  ...ROLE_LOCALS,
  ...SYSTEM_LOCALS,
  ...Object.keys(SEND_AS_LOCALS).map(titleLocal),
  ...Object.values(SEND_AS_LOCALS).filter((l): l is string => !!l),
]);

/** Every reserved local part, sorted (the read-only list on the board page). */
export const RESERVED_LOCALS: readonly string[] = Array.from(RESERVED).sort();

/** Case and surrounding spaces are ignored; "president+x@" is president@. Only the org's own domain counts. */
export function isRoleAddress(email: string | null | undefined, domain: string): boolean {
  return isOrgEmail(email, domain) && RESERVED.has(normalizeEmail(email).split("@")[0].split("+")[0]);
}
