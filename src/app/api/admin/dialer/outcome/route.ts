import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { saveOutcome } from "@/lib/dialer/service";
import { respond } from "@/lib/dialer/respond";

export const dynamic = "force-dynamic";

/** Save a call's result. Body: { callSid, householdId, outcome }. The call must be yours and for that household. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requirePermission("canUseDialer");
  if (error) return error;
  return respond(await saveOutcome(admin, await req.json().catch(() => null)));
}
