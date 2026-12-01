import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { actorFor } from "@/lib/email-routing/actor";
import { addTestNumber, removeTestNumber } from "@/lib/phone/test-number-service";
import { menuRespond } from "@/lib/phone/menu/respond";

export const dynamic = "force-dynamic";

/** Add the settings account's test number. Body: { number }. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requirePermission("canManagePhoneRouting");
  if (error) return error;
  const body = await req.json().catch(() => null);
  return menuRespond(await addTestNumber(await actorFor(admin), body?.number));
}

/** Remove the test number. Body: { numberId }. */
export async function DELETE(req: NextRequest) {
  const { admin, error } = await requirePermission("canManagePhoneRouting");
  if (error) return error;
  const body = await req.json().catch(() => null);
  return menuRespond(await removeTestNumber(await actorFor(admin), body?.numberId));
}
