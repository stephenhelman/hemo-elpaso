import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { actorFor } from "@/lib/email-routing/actor";
import { startTestNumberVerification } from "@/lib/phone/test-number-service";
import { menuRespond } from "@/lib/phone/menu/respond";

export const dynamic = "force-dynamic";

/** Ring the test number and show the code its owner must type. Body: { numberId }. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requirePermission("canManagePhoneRouting");
  if (error) return error;
  const body = await req.json().catch(() => null);
  return menuRespond(await startTestNumberVerification(await actorFor(admin), body?.numberId));
}
