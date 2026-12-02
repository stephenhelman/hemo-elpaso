import { NextRequest } from "next/server";
import { requireAnyPermission } from "@/lib/permissions";
import { actorFor } from "@/lib/email-routing/actor";
import { approveDraft } from "@/lib/phone/menu/approval";
import { refuseMenuDecision } from "@/lib/phone/menu/decider";
import { menuRespond } from "@/lib/phone/menu/respond";

export const dynamic = "force-dynamic";

/** The President (before launch also the Vice President) approves what they were shown. Body: { versionId, revision, currentId }. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requireAnyPermission(["canApprovePhoneMenu", "canRollBackPhoneMenu"]);
  if (error) return error;
  const refused = await refuseMenuDecision(admin);
  if (refused) return refused;
  const body = await req.json().catch(() => null);
  const actor = await actorFor(admin);
  return menuRespond(await approveDraft({ ...actor, isSettingsAdmin: admin.isSettingsAdmin, boardRoles: admin.boardRoles }, body));
}
