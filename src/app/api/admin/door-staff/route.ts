import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { reply } from "@/lib/door/route";
import { setDoorGrant, setOpenHours } from "@/lib/door/grants";

export const dynamic = "force-dynamic";

/** Give or take back door access, or set how early it opens. President and Vice President (lib/door/grants.ts). */
export async function POST(req: NextRequest) {
  const events = await requirePermission("canTargetEvents");
  if (events.error) return events.error;
  const { admin, error } = await requirePermission("canManageUsers");
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  return reply(body.hours !== undefined ? await setOpenHours(admin!, body.hours) : await setDoorGrant(admin!, body.patientId, body.on));
}
