/**
 * "Before launch": has the New phone menu switch ever been turned on in this database? Until it has, the Vice President
 * may approve or reject a menu as well as the President (./rules.ts). There is no setting and no toggle: the first
 * switch-on ends it.
 *
 * Launched means a PHONE_MENU_V2_ON audit row exists, OR the switch's app_settings row does. The audit row alone is not
 * enough: access logs are deleted after 3 years (lib/retention.ts). The settings row is written only by setMenuV2, whose
 * first change can only be to ON, and is never purged. A damaged row counts as launched.
 */
import { AuditAction, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { MENU_V2_KEY } from "../menu-v2-rules";

type Db = Prisma.TransactionClient | typeof prisma;

export type Launched = (db?: Db) => Promise<boolean>;

export const menuLaunched: Launched = async (db = prisma) => {
  if (await db.auditLog.findFirst({ where: { action: AuditAction.PHONE_MENU_V2_ON }, select: { id: true } })) return true;
  return !!(await db.appSetting.findUnique({ where: { key: MENU_V2_KEY }, select: { key: true } }));
};

/**
 * One transaction at a time decides what the current menu is: approve and roll back both take this. Switching the new menu
 * on takes it too, so an approval under the pre-launch exception cannot slip past the first switch-on.
 */
export const lockCurrent = (tx: Prisma.TransactionClient) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('phone_menu_current'))`;

/** The audit code of an approval made under the exception. A code, not words: audit entries hold ids and codes only. */
export const VP_PRE_LAUNCH = "vp_pre_launch";

/**
 * Which of these versions the Vice President approved before launch, read from the approval's audit entry. The mark lasts
 * as long as that entry does (3 years).
 */
export async function approvedPreLaunch(versionIds: readonly string[], db: Db = prisma): Promise<Set<string>> {
  if (!versionIds.length) return new Set();
  const rows = await db.auditLog.findMany({
    where: { action: AuditAction.PHONE_MENU_APPROVED, resourceId: { in: [...versionIds] } },
    select: { resourceId: true, changes: true },
  });
  return new Set(rows.filter((r) => (r.changes as { exception?: unknown } | null)?.exception === VP_PRE_LAUNCH).map((r) => r.resourceId as string));
}
