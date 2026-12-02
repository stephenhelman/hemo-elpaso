import { NextRequest } from "next/server";
import { requireBoardMember } from "@/lib/permissions";
import { callbackSummary } from "@/lib/dialer/callback";
import { respond } from "@/lib/dialer/respond";

export const dynamic = "force-dynamic";

/** How one of your own callback attempts is going. No phone numbers, no caller. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { admin, error } = await requireBoardMember();
  if (error) return error;
  return respond(await callbackSummary(admin.id, params.id));
}
