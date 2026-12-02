import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { actorFor } from "@/lib/email-routing/actor";
import { setLineBackups } from "@/lib/phone/menu/backup-service";
import { menuRespond } from "@/lib/phone/menu/respond";

export const dynamic = "force-dynamic";

/** Who backs up a line of the new menu. Body: { optionId, language, backups: string[] } (board member ids, in order; [] clears). */
export async function PUT(req: NextRequest) {
  const { admin, error } = await requirePermission("canManagePhoneRouting");
  if (error) return error;
  const body = await req.json().catch(() => null);
  return menuRespond(await setLineBackups(await actorFor(admin), body));
}
