import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { actorFor } from "@/lib/email-routing/actor";
import { withdrawDraft } from "@/lib/phone/menu/approval";
import { menuRespond } from "@/lib/phone/menu/respond";

export const dynamic = "force-dynamic";

/** Take the draft back from the President. Body: { versionId }. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requirePermission("canManagePhoneRouting");
  if (error) return error;
  const body = await req.json().catch(() => null);
  return menuRespond(await withdrawDraft(await actorFor(admin), body));
}
