import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { actorFor } from "@/lib/email-routing/actor";
import { setLineDuty } from "@/lib/phone/menu/line-service";
import { menuRespond } from "@/lib/phone/menu/respond";

export const dynamic = "force-dynamic";

/** Who answers a line of the new menu. Body: { optionId, language, duty: "inherit" | null | numberId }. */
export async function PUT(req: NextRequest) {
  const { admin, error } = await requirePermission("canManagePhoneRouting");
  if (error) return error;
  const body = await req.json().catch(() => null);
  return menuRespond(await setLineDuty(await actorFor(admin), body));
}
