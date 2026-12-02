import { requireBoardMember } from "@/lib/permissions";
import { issueCallbackToken } from "@/lib/dialer/callback";
import { respond } from "@/lib/dialer/respond";

export const dynamic = "force-dynamic";

/** A short-lived browser calling token for a board member who has a live callback (phone_dialer on). */
export async function POST() {
  const { admin, error } = await requireBoardMember();
  if (error) return error;
  return respond(await issueCallbackToken(admin.id));
}
