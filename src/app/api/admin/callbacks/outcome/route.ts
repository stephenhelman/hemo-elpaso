import { NextRequest } from "next/server";
import { requireBoardMember } from "@/lib/permissions";
import { saveCallbackOutcome } from "@/lib/dialer/callback";
import { respond } from "@/lib/dialer/respond";

export const dynamic = "force-dynamic";

/** Save an attempt's result. Body: { callSid, outcome }. The attempt must be yours. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requireBoardMember();
  if (error) return error;
  return respond(await saveCallbackOutcome(admin.id, await req.json().catch(() => null)));
}
