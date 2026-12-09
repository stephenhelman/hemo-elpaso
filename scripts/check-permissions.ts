/**
 * Run: npm run check:permissions (pure, no DB).
 * Asserts the locked rules of the permissions matrix:
 *  - health-information (phi) permissions belong to PRESIDENT and VICE_PRESIDENT only (published Privacy Policy);
 *  - the settings-only admin never holds a data permission, and always holds the admin-only settings permissions;
 *  - at least one of President / VP always holds canManageUsers;
 *  - a stored or hand-edited matrix can never breach any of these; the code defaults are the fallback.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  ADMIN_ONLY_PERMISSIONS, DEFAULT_MATRIX, OFFICER_ROLES, PERMISSION_CATALOG, PERMISSION_KEYS, ROLE_KEYS, ROLE_PERMISSIONS, type Matrix, type Permission,
} from "../src/lib/permission-catalog";
import { DIALER_ASSIGNEE_NOTE, DIALER_ROLES_NOTE, applyLocks, cellLock, resolveMatrix, validateMatrix, matrixToCells } from "../src/lib/permission-rules";
import { canDialFor } from "../src/lib/dialer/rules";
import { acceptedInput, editorMayEdit, isUnusedDraft, withoutTargeting } from "../src/lib/events/access";
import { changeMatrix } from "../src/lib/permission-matrix/change";
import { resolvePermissions } from "../src/lib/permissions";

const holders = (m: Matrix, p: Permission) => ROLE_KEYS.filter((r) => m[r].includes(p)).sort();
const phi: Permission[] = PERMISSION_CATALOG.filter((p) => p.phi).map((p) => p.key);
const data: Permission[] = PERMISSION_CATALOG.filter((p) => p.category === "data").map((p) => p.key);
const clone = (m: Matrix): Matrix => JSON.parse(JSON.stringify(m));

test("canViewPHI and canReviewVerification: PRESIDENT and VICE_PRESIDENT only", () => {
  assert.deepEqual(holders(DEFAULT_MATRIX, "canViewPHI"), ["PRESIDENT", "VICE_PRESIDENT"]);
  assert.deepEqual(holders(DEFAULT_MATRIX, "canReviewVerification"), ["PRESIDENT", "VICE_PRESIDENT"]);
});

test("canUseDialer: not health data; President, VP and Member at Large by default; any board role may hold it, admin never", () => {
  assert.equal(phi.includes("canUseDialer"), false);
  assert.deepEqual(holders(DEFAULT_MATRIX, "canUseDialer"), ["BOARD_MEMBER_AT_LARGE", "PRESIDENT", "VICE_PRESIDENT"]);
  for (const r of ROLE_KEYS.filter((x) => x !== "ADMIN")) {
    assert.equal(cellLock(r, "canUseDialer"), null, r);
    const m = clone(DEFAULT_MATRIX); if (!m[r].includes("canUseDialer")) m[r].push("canUseDialer");
    assert.equal(validateMatrix(m).ok, true, r);
    // holding it gives nothing about health, and no event management
    const perms = resolvePermissions("board", [r], m);
    if (r !== "PRESIDENT" && r !== "VICE_PRESIDENT") for (const p of phi) assert.equal(perms.has(p), false, `${r} ${p}`);
  }
  assert.deepEqual(cellLock("ADMIN", "canUseDialer"), { reason: "admin_no_data", value: false });
  const toAdmin = clone(DEFAULT_MATRIX); toAdmin.ADMIN.push("canUseDialer");
  assert.equal(validateMatrix(toAdmin).ok, false);
  assert.equal(resolveMatrix([{ role: "ADMIN", permission: "canUseDialer", granted: true }]).ADMIN.includes("canUseDialer"), false);
  assert.equal(resolvePermissions("admin", ["BOARD_MEMBER_AT_LARGE"], DEFAULT_MATRIX).has("canUseDialer"), false, "the settings account, even with a board role");
  assert.deepEqual([...OFFICER_ROLES], ["PRESIDENT", "VICE_PRESIDENT", "SECRETARY", "TREASURER"]);
});

test("events: editing is for any board role and is not health data; targeting is locked to President / VP; the old key is gone", () => {
  assert.equal(phi.includes("canEditEvents"), false);
  assert.equal(phi.includes("canTargetEvents"), true);
  assert.equal(PERMISSION_KEYS.includes("canManageEvents" as Permission), false);
  for (const r of ROLE_KEYS.filter((x) => x !== "ADMIN")) {
    assert.equal(cellLock(r, "canEditEvents"), null, r);
    if (r !== "PRESIDENT" && r !== "VICE_PRESIDENT") assert.deepEqual(cellLock(r, "canTargetEvents"), { reason: "phi_policy", value: false }, r);
  }
  for (const p of ["canEditEvents", "canTargetEvents"] as const) assert.deepEqual(cellLock("ADMIN", p), { reason: "admin_no_data", value: false }, p);
  // stored rows of the retired permission change nothing; the new keys have their code defaults until saved
  const old = resolveMatrix([{ role: "PRESIDENT", permission: "canManageEvents", granted: false }, { role: "SECRETARY", permission: "canManageEvents", granted: true }]);
  assert.deepEqual(old, DEFAULT_MATRIX);
});

test("events: what an editor sends and receives never carries status or targeting; the delete rule", () => {
  const body = { titleEn: "a", status: "published", targetConditions: [], targetAgeGroups: ["0_5"], targetAudience: "youth", allowUninvitedRequests: false, virtualEnabled: false };
  assert.deepEqual(acceptedInput({ edit: true, target: false }, body), { titleEn: "a", virtualEnabled: false });
  assert.deepEqual(acceptedInput({ edit: true, target: true }, body), body);
  assert.deepEqual(withoutTargeting({ id: "1", status: "draft", targeting: {}, targetAudience: "all", allowUninvitedRequests: true }), { id: "1", status: "draft" });
  assert.deepEqual(["draft", "published", "cancelled", "completed"].map(editorMayEdit), [true, true, false, false]);
  const none = { rsvps: 0, checkIns: 0, invitations: 0, rsvpRequests: 0 };
  assert.equal(isUnusedDraft({ status: "draft", _count: none }), true);
  assert.equal(isUnusedDraft({ status: "published", _count: none }), false);
  for (const k of Object.keys(none)) assert.equal(isUnusedDraft({ status: "draft", _count: { ...none, [k]: 1 } }), false, k);
  assert.ok(!readFileSync("src/app/api/admin/events/route.ts", "utf8").includes("generateInvitations"), "a new event is a draft: creating never matches");
});

test("every phi permission is held only by PRESIDENT / VICE_PRESIDENT in the defaults", () => {
  for (const p of phi) for (const h of holders(DEFAULT_MATRIX, p)) assert.ok(["PRESIDENT", "VICE_PRESIDENT"].includes(h), `${p}: ${h}`);
  for (const p of ["canViewPHI", "canReviewVerification", "canManageUsers", "canTargetEvents", "canApproveAssistance", "canViewAuditLogs"] as Permission[]) {
    assert.ok(phi.includes(p), `${p} is flagged phi`);
  }
});

test("the data inventory says who holds what, as the code defaults do", () => {
  const lines = readFileSync("docs/legal/DATA_INVENTORY.md", "utf8").split("\n");
  const who = (p: Permission) => lines.find((l) => l.startsWith(`| \`${p}\` |`))!.split("|")[2].trim();
  assert.deepEqual(holders(DEFAULT_MATRIX, "canAssignBoardRoles"), ["ADMIN"]);
  assert.equal(who("canAssignBoardRoles"), "Admin (settings account) only");
  assert.deepEqual(holders(DEFAULT_MATRIX, "canTargetEvents"), ["PRESIDENT", "VICE_PRESIDENT"]);
  assert.equal(who("canTargetEvents"), "President, VP (never admin; locked to those two)");
  assert.deepEqual(holders(DEFAULT_MATRIX, "canEditEvents"), [...OFFICER_ROLES].sort());
  assert.equal(who("canEditEvents"), "President, VP, Secretary and Treasurer by default; assignable to any board role (never admin)");
  assert.deepEqual(holders(DEFAULT_MATRIX, "canViewAuditLogs"), ["PRESIDENT", "VICE_PRESIDENT"]);
  assert.equal(who("canViewAuditLogs"), "President, VP");
  assert.deepEqual([...holders(DEFAULT_MATRIX, "canEditSiteContent")].sort(), ["ADMIN", "PRESIDENT", "SECRETARY", "TREASURER", "VICE_PRESIDENT"]);
  assert.equal(who("canEditSiteContent"), "President, VP, Secretary, Treasurer, Admin (settings account)");
  for (const p of ["canManageUsers", "canViewPHI"] as const) {
    assert.deepEqual(holders(DEFAULT_MATRIX, p), ["PRESIDENT", "VICE_PRESIDENT"], p);
    assert.match(who(p), /\(never admin\)/, p);
  }
  assert.ok(lines.some((l) => l.startsWith("| First name, last name, email |") && l.includes("board/invite") && l.includes("Entered by the settings account (admin@) only")));
});

test("admin holds no data permission, and exactly the settings ones", () => {
  for (const p of data) assert.equal(DEFAULT_MATRIX.ADMIN.includes(p), false, p);
  for (const p of ADMIN_ONLY_PERMISSIONS) assert.ok(DEFAULT_MATRIX.ADMIN.includes(p), p);
  assert.ok(DEFAULT_MATRIX.ADMIN.includes("canEditSiteContent"));
});

test("officers lost the admin-only settings permissions but keep canEditSiteContent", () => {
  for (const r of ["PRESIDENT", "VICE_PRESIDENT", "SECRETARY", "TREASURER"] as const) {
    for (const p of ADMIN_ONLY_PERMISSIONS) assert.equal(ROLE_PERMISSIONS[r].includes(p), false, `${r} ${p}`);
    assert.ok(ROLE_PERMISSIONS[r].includes("canEditSiteContent"), r);
  }
  assert.equal(ROLE_PERMISSIONS.TREASURER.includes("canViewAuditLogs"), false);
});

test("the defaults satisfy every lock", () => {
  assert.deepEqual(validateMatrix(DEFAULT_MATRIX), { ok: true, value: DEFAULT_MATRIX });
});

test("a save that grants a phi permission to another role is rejected", () => {
  const m = clone(DEFAULT_MATRIX);
  m.SECRETARY.push("canViewPHI");
  const v = validateMatrix(m);
  assert.equal(v.ok, false);
  assert.equal(!v.ok && v.error, "locked_cell");
  assert.ok(cellLock("TREASURER", "canViewPHI"));
});

test("a save that gives admin a data permission, or takes a settings permission away, is rejected", () => {
  const a = clone(DEFAULT_MATRIX); a.ADMIN.push("canViewEventStats");
  assert.equal(validateMatrix(a).ok, false);
  const b = clone(DEFAULT_MATRIX); b.ADMIN = b.ADMIN.filter((p) => p !== "canManagePermissions");
  assert.equal(validateMatrix(b).ok, false);
});

test("a save that leaves no President/VP holding canManageUsers is rejected", () => {
  const m = clone(DEFAULT_MATRIX);
  m.PRESIDENT = m.PRESIDENT.filter((p) => p !== "canManageUsers");
  m.VICE_PRESIDENT = m.VICE_PRESIDENT.filter((p) => p !== "canManageUsers");
  const v = validateMatrix(m);
  assert.equal(!v.ok && v.error, "no_user_manager");
  // one of them is enough
  m.VICE_PRESIDENT.push("canManageUsers");
  assert.equal(validateMatrix(m).ok, true);
});

test("a tampered stored table can never breach a lock (resolveMatrix re-applies them)", () => {
  const cells = [
    { role: "ADMIN", permission: "canViewPHI", granted: true },
    { role: "ADMIN", permission: "canManageUsers", granted: true },
    { role: "SECRETARY", permission: "canViewPHI", granted: true },
    { role: "SECRETARY", permission: "canManageSettings", granted: true },
    { role: "ADMIN", permission: "canManagePermissions", granted: false },
    { role: "NOBODY", permission: "canViewPHI", granted: true },
    { role: "SECRETARY", permission: "canDoAnything", granted: true },
  ];
  const m = resolveMatrix(cells);
  assert.equal(m.ADMIN.includes("canViewPHI"), false);
  assert.equal(m.ADMIN.includes("canManageUsers"), false);
  assert.equal(m.SECRETARY.includes("canViewPHI"), false);
  assert.equal(m.SECRETARY.includes("canManageSettings"), false);
  assert.ok(m.ADMIN.includes("canManagePermissions"));
});

test("stored grid that removes canManageUsers from President and VP falls back for that permission", () => {
  const m = resolveMatrix([
    { role: "PRESIDENT", permission: "canManageUsers", granted: false },
    { role: "VICE_PRESIDENT", permission: "canManageUsers", granted: false },
  ]);
  assert.ok(m.PRESIDENT.includes("canManageUsers") || m.VICE_PRESIDENT.includes("canManageUsers"));
});

test("empty or missing table gives the code defaults; the full grid round-trips", () => {
  assert.deepEqual(resolveMatrix([]), DEFAULT_MATRIX);
  assert.deepEqual(resolveMatrix(null), DEFAULT_MATRIX);
  assert.deepEqual(resolveMatrix(matrixToCells(DEFAULT_MATRIX)), DEFAULT_MATRIX);
  assert.equal(matrixToCells(DEFAULT_MATRIX).length, ROLE_KEYS.length * PERMISSION_KEYS.length);
});

test("admin account resolves to settings permissions only, even if it somehow holds a board role", () => {
  const perms = resolvePermissions("admin", ["PRESIDENT"], DEFAULT_MATRIX);
  for (const p of data) assert.equal(perms.has(p), false, p);
  assert.ok(perms.has("canManagePermissions"));
  const officer = resolvePermissions("board", ["VICE_PRESIDENT"], DEFAULT_MATRIX);
  assert.ok(officer.has("canViewPHI"));
  assert.equal(officer.has("canManagePermissions"), false);
});

test("changeMatrix: persists, audits via persist, invalidates, notifies; rejects locked cells without side effects", async () => {
  const calls: string[] = [];
  const deps = {
    readCurrent: async () => DEFAULT_MATRIX,
    persist: async () => { calls.push("persist"); },
    invalidate: () => { calls.push("invalidate"); },
    notifyOfficers: async () => { calls.push("notify"); return true; },
  };
  const ok = clone(DEFAULT_MATRIX); ok.SECRETARY.push("canViewFinancials");
  const r = await changeMatrix(deps, ok, { id: "a", name: "Admin" });
  assert.equal(r.ok && r.changed, true);
  assert.deepEqual(calls, ["persist", "invalidate", "notify"]);

  calls.length = 0;
  const bad = clone(DEFAULT_MATRIX); bad.SECRETARY.push("canViewPHI");
  assert.equal((await changeMatrix(deps, bad, { id: "a", name: "Admin" })).ok, false);
  assert.equal((await changeMatrix(deps, DEFAULT_MATRIX, { id: "a", name: "Admin" })).ok, true);
  assert.deepEqual(calls, []);
});

test("applyLocks drops unknown roles and permissions", () => {
  const m = applyLocks({ PRESIDENT: ["canViewPHI", "bogus"], GHOST: ["canViewPHI"] });
  // what is locked ON for the President (changing the phone duty, approving and rolling back the phone menu) is there
  // whether or not it was asked for
  assert.deepEqual(m.PRESIDENT, ["canViewPHI", "canSwapPhoneDuty", "canApprovePhoneMenu", "canRollBackPhoneMenu"]);
});

test("canApprovePhoneMenu is the President's alone; canRollBackPhoneMenu is the President's and the Vice President's; admin holds neither", () => {
  assert.deepEqual(holders(DEFAULT_MATRIX, "canApprovePhoneMenu"), ["PRESIDENT"]);
  assert.deepEqual(holders(DEFAULT_MATRIX, "canRollBackPhoneMenu"), ["PRESIDENT", "VICE_PRESIDENT"]);
  for (const role of ROLE_KEYS) {
    if (role === "ADMIN") {
      for (const p of ["canApprovePhoneMenu", "canRollBackPhoneMenu"] as const) assert.deepEqual(cellLock(role, p), { reason: "admin_no_data", value: false }, p);
      continue;
    }
    assert.deepEqual(cellLock(role, "canApprovePhoneMenu"), { reason: "president_only", value: role === "PRESIDENT" }, role);
    assert.deepEqual(cellLock(role, "canRollBackPhoneMenu"), { reason: "officers_only", value: role === "PRESIDENT" || role === "VICE_PRESIDENT" }, role);
  }
  // not data for anyone else, and not health information (so they are not tied to the privacy policy)
  assert.ok(data.includes("canApprovePhoneMenu") && data.includes("canRollBackPhoneMenu") && !phi.includes("canApprovePhoneMenu") && !phi.includes("canRollBackPhoneMenu"));
  // a save that gives either to someone else, or takes it from who must hold it, is refused; the cells can't be edited
  const toSecretary = clone(DEFAULT_MATRIX); toSecretary.SECRETARY.push("canApprovePhoneMenu");
  assert.deepEqual(validateMatrix(toSecretary), { ok: false, error: "locked_cell", role: "SECRETARY", permission: "canApprovePhoneMenu" });
  const toVp = clone(DEFAULT_MATRIX); toVp.VICE_PRESIDENT.push("canApprovePhoneMenu");
  assert.equal(validateMatrix(toVp).ok, false);
  const fromPresident = clone(DEFAULT_MATRIX); fromPresident.PRESIDENT = fromPresident.PRESIDENT.filter((p) => p !== "canApprovePhoneMenu");
  assert.equal(validateMatrix(fromPresident).ok, false);
  const toTreasurer = clone(DEFAULT_MATRIX); toTreasurer.TREASURER.push("canRollBackPhoneMenu");
  assert.equal(validateMatrix(toTreasurer).ok, false);
  // a hand-edited table can't grant them either
  const stored = applyLocks({ SECRETARY: ["canApprovePhoneMenu", "canRollBackPhoneMenu"], VICE_PRESIDENT: ["canApprovePhoneMenu"] });
  assert.ok(!stored.SECRETARY.includes("canApprovePhoneMenu") && !stored.SECRETARY.includes("canRollBackPhoneMenu") && !stored.VICE_PRESIDENT.includes("canApprovePhoneMenu") && stored.VICE_PRESIDENT.includes("canRollBackPhoneMenu"));
  const adminPerms = resolvePermissions("admin", ["PRESIDENT"], DEFAULT_MATRIX);
  assert.ok(!adminPerms.has("canApprovePhoneMenu") && !adminPerms.has("canRollBackPhoneMenu"), "the settings account never holds them, even with a board role");
});

test("the permissions API is gated by canManagePermissions first, and the recap route uses requirePermission", () => {
  const src = readFileSync("src/app/api/admin/settings/permissions/route.ts", "utf8");
  for (const h of Array.from(src.matchAll(/export async function (GET|PUT)\(/g))) {
    assert.ok(src.slice(h.index!).indexOf('requirePermission("canManagePermissions")') < 200, h[1]);
  }
  assert.ok(readFileSync("src/app/api/admin/events/[id]/recap/route.ts", "utf8").includes('requirePermission("canEditEvents")'));
});

test("no admin API route is left without requirePermission/requireAnyPermission", async () => {
  const { execSync } = await import("node:child_process");
  const files = execSync("find src/app/api/admin -name route.ts", { encoding: "utf8" }).trim().split("\n");
  for (const f of files) {
    // what someone does about themselves needs no permission: their phone settings (a board role) and their own
    // language (any board account). Nowhere else may use either guard. NAMED EXCEPTION: the callbacks routes
    // (/api/admin/callbacks/*) are for a board member holding an ASSIGNED callback: requireBoardMember here, and the
    // service (lib/dialer/callback.ts) decides per call from the assignment, never from canUseDialer.
    const own = f.startsWith("src/app/api/admin/my-phone/") || f.startsWith("src/app/api/admin/callbacks/") ? "requireBoardMember" : f === "src/app/api/admin/my-language/route.ts" ? "requireBoardSession" : null;
    const src = readFileSync(f, "utf8");
    // the door routes admit any signed-in board member and decide in lib/door/api.ts (check:door-staff proves it)
    const door = /^src\/app\/api\/admin\/(checkin|door)\//.test(f);
    assert.match(src, door ? /requireDoorUser\(\)/ : own ? new RegExp(`${own}\\(\\)`) : /requirePermission|requireAnyPermission/, f);
    for (const guard of ["requireBoardMember", "requireBoardSession"]) if (guard !== own) assert.ok(!src.includes(guard), `${f}: ${guard}`);
  }
});

test("the board-role assignment code refuses the admin account", () => {
  const src = readFileSync("src/lib/board/assign.ts", "utf8");
  assert.ok(src.includes("admin_cannot_hold_board_role"));
});

test("the callbacks exception to canUseDialer is exactly four routes, each handing over to the assignment checks, and no permission cell grants it", async () => {
  const { execSync } = await import("node:child_process");
  const files = execSync("find src/app/api/admin/callbacks -name route.ts", { encoding: "utf8" }).trim().split("\n").sort();
  assert.deepEqual(files, ["calls/[id]", "outcome", "start", "token"].map((d) => `src/app/api/admin/callbacks/${d}/route.ts`).sort());
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    assert.ok(/from "@\/lib\/dialer\/callback"/.test(src) && !src.includes("canUseDialer"), f);
  }
  // the permission-based dialing rule still refuses a callback for everyone
  assert.equal(canDialFor(() => true, true, "callback"), false);
  // and the exception is written down where the rule is
  assert.match(readFileSync("src/lib/permission-rules.ts", "utf8"), /NAMED EXCEPTION \(callbacks/);
  assert.equal(DIALER_ASSIGNEE_NOTE.en, "Callback assignees can dial only the callbacks assigned to them.");
  assert.ok(DIALER_ASSIGNEE_NOTE.es.length > 10);
  assert.equal(DIALER_ROLES_NOTE.en, "Board members who aren’t officers can call only from the event call list, after signing the pledge.");
  assert.match(readFileSync("src/app/admin/settings/permissions/page.tsx", "utf8"), /\$\{DIALER_ROLES_NOTE\[locale\]\} \$\{DIALER_ASSIGNEE_NOTE\[locale\]\}/);
});
