import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { startCall } from "@/lib/dialer/service";
import { respond } from "@/lib/dialer/respond";

export const dynamic = "force-dynamic";

/** Start a call. Body: { householdId, memberId?, purpose, eventId?, reason? (general only), mode: "browser" | "phone" }. Never a phone number. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requirePermission("canUseDialer");
  if (error) return error;
  return respond(await startCall(admin, await req.json().catch(() => null)));
}
