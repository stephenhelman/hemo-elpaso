import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { actorFor } from "@/lib/email-routing/actor";
import { rejectDraft } from "@/lib/phone/menu/approval";
import { menuRespond } from "@/lib/phone/menu/respond";

export const dynamic = "force-dynamic";

/** The President rejects what they were shown. Body: { versionId, revision, reason? }. The reason is shown to the settings account only. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requirePermission("canApprovePhoneMenu");
  if (error) return error;
  const body = await req.json().catch(() => null);
  const actor = await actorFor(admin);
  return menuRespond(await rejectDraft({ ...actor, isSettingsAdmin: admin.isSettingsAdmin, boardRoles: admin.boardRoles }, body));
}
