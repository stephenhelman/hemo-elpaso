import { NextRequest } from "next/server";
import { requireBoardMember } from "@/lib/permissions";
import { startCallback } from "@/lib/dialer/callback";
import { respond } from "@/lib/dialer/respond";

export const dynamic = "force-dynamic";

/** Start a callback attempt. Body: { voicemailId, mode: "browser" | "phone" }. Never a number. Allowed by the assignment (lib/dialer/callback.ts), not a permission. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requireBoardMember();
  if (error) return error;
  return respond(await startCallback(admin.id, await req.json().catch(() => null)));
}
