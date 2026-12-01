import { NextResponse } from "next/server";
import { BoardRoleType } from "@prisma/client";
import { resolveSession } from "@/lib/identity/session";
import { DEFAULT_MATRIX, permissionDef, type Matrix, type Permission } from "@/lib/permission-catalog";
import { getMatrix } from "@/lib/permission-matrix";
import { asLang, type BoardLang } from "@/lib/board/language";

// -------------------------------------------------------
// Permission catalog, defaults and locked rules
// -------------------------------------------------------
// The catalog and the code defaults live in ./permission-catalog (pure). The role x permission grid is stored in
// role_permissions and read through ./permission-matrix (tag-cached; code defaults are the fallback). The locked
// rules (./permission-rules) are applied on every read, so a stored row can never breach them.
export type { Permission } from "@/lib/permission-catalog";
export { ROLE_PERMISSIONS } from "@/lib/permission-catalog";

// -------------------------------------------------------
// Aggregate permissions across a set of roles
// -------------------------------------------------------
export function getPermissions(roles: BoardRoleType[], matrix: Matrix = DEFAULT_MATRIX): Set<Permission> {
  const permissions = new Set<Permission>();
  for (const role of roles) {
    for (const perm of matrix[role] ?? []) permissions.add(perm);
  }
  return permissions;
}

export function hasPermission(roles: BoardRoleType[], permission: Permission, matrix: Matrix = DEFAULT_MATRIX): boolean {
  return getPermissions(roles, matrix).has(permission);
}

/**
 * Permissions for an account. The settings-only `admin` account resolves from the ADMIN row ONLY (board roles are
 * ignored, so an admin that somehow also holds an officer role still gets no data access), and data permissions are
 * stripped again here as a second line of defence.
 */
export function resolvePermissions(patientRole: string, activeRoles: BoardRoleType[], matrix: Matrix): Set<Permission> {
  if (patientRole === "admin") {
    return new Set(matrix.ADMIN.filter((p) => permissionDef(p).category === "settings"));
  }
  return getPermissions(activeRoles, matrix);
}

// -------------------------------------------------------
// Admin with permissions — single DB call
// Returns null if not authenticated or not a board/admin user
// -------------------------------------------------------
export interface AdminWithPermissions {
  id: string;
  email: string;
  role: string;
  boardRoles: { role: BoardRoleType; active: boolean }[];
  /** Their saved board language, or null when they haven't chosen (lib/board/locale.ts). */
  boardLanguage: BoardLang | null;
  permissions: Set<Permission>;
  // true for the settings-only organizational account (role "admin"). It is NOT a super admin: it passes no check
  // it does not hold.
  isSettingsAdmin: boolean;
  can: (permission: Permission) => boolean;
}

export async function getAdminWithPermissions(): Promise<AdminWithPermissions | null> {
  // Board access depends on HOW the person signed in (lib/identity/rules.ts resolveMode): an @<mail domain> Google
  // Workspace identity of someone who is an admin or holds an active board role. A personal Gmail is a family session,
  // even for an officer, and gets null here.
  const s = await resolveSession();
  if (!s || s.mode !== "board" || !s.patient) return null;
  const patient = s.patient;

  const isSettingsAdmin = patient.role === "admin";
  const permissions = resolvePermissions(patient.role, patient.activeRoles, await getMatrix());

  return {
    id: patient.id,
    email: patient.email ?? "",
    role: patient.role,
    boardRoles: patient.activeRoles.map((role) => ({ role, active: true })),
    boardLanguage: asLang(patient.boardLanguage),
    permissions,
    isSettingsAdmin,
    can: (permission: Permission) => permissions.has(permission),
  };
}

// -------------------------------------------------------
// requirePermission — drop-in for API routes
// Returns { admin } on success or { error: NextResponse } on failure
// -------------------------------------------------------
export async function requirePermission(
  permission: Permission,
): Promise<
  | { admin: AdminWithPermissions; error: null }
  | { admin: null; error: NextResponse }
> {
  const admin = await getAdminWithPermissions();

  if (!admin) {
    return {
      admin: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (!admin.can(permission)) {
    return {
      admin: null,
      error: NextResponse.json(
        { error: `Forbidden: requires ${permission}` },
        { status: 403 },
      ),
    };
  }

  return { admin, error: null };
}

// -------------------------------------------------------
// requireBoardMember — for what a board member does about THEMSELVES (their own phone settings, the pledge). No
// permission: any active board role. The settings-only admin account is not a board member. Routes that use it must
// act only on admin.id.
// -------------------------------------------------------
export const isBoardMember = (admin: Pick<AdminWithPermissions, "isSettingsAdmin" | "boardRoles"> | null): boolean =>
  !!admin && !admin.isSettingsAdmin && admin.boardRoles.some((r) => r.active);

export async function requireBoardMember(): Promise<
  | { admin: AdminWithPermissions; error: null }
  | { admin: null; error: NextResponse }
> {
  const admin = await getAdminWithPermissions();
  if (!admin) return { admin: null, error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (!isBoardMember(admin)) return { admin: null, error: NextResponse.json({ error: "not_board" }, { status: 403 }) };
  return { admin, error: null };
}

// -------------------------------------------------------
// requireBoardSession — for what ANY signed-in board account does about itself, the settings-only admin included (its
// own language). No permission. Routes that use it must act only on admin.id.
// -------------------------------------------------------
export async function requireBoardSession(): Promise<
  | { admin: AdminWithPermissions; error: null }
  | { admin: null; error: NextResponse }
> {
  const admin = await getAdminWithPermissions();
  if (!admin) return { admin: null, error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  return { admin, error: null };
}

// -------------------------------------------------------
// requireAnyPermission — for routes that accept multiple permissions
// -------------------------------------------------------
export async function requireAnyPermission(
  permissions: Permission[],
): Promise<
  | { admin: AdminWithPermissions; error: null }
  | { admin: null; error: NextResponse }
> {
  const admin = await getAdminWithPermissions();

  if (!admin) {
    return {
      admin: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const hasAny = permissions.some((p) => admin.can(p));

  if (!hasAny) {
    return {
      admin: null,
      error: NextResponse.json(
        {
          error: `Forbidden: requires one of [${permissions.join(", ")}]`,
        },
        { status: 403 },
      ),
    };
  }

  return { admin, error: null };
}

/**
 * The decision behind requirePermission / requireAnyPermission, pure so it can be tested without a session:
 * no admin = 401, none of the permissions held = 403. A permission must be named exactly: holding canReviewRegistrations
 * never satisfies a route that asks for canManageUsers.
 */
export function accessDecision(
  admin: { can: (p: Permission) => boolean } | null,
  permissions: readonly Permission[],
): "ok" | "unauthorized" | "forbidden" {
  if (!admin) return "unauthorized";
  return permissions.some((p) => admin.can(p)) ? "ok" : "forbidden";
}
