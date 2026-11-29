import { requirePermission } from "@/lib/permissions";
import { issueToken } from "@/lib/dialer/service";
import { respond } from "@/lib/dialer/respond";

export const dynamic = "force-dynamic";

/** A short-lived browser calling token for the signed-in board member (canUseDialer, phone_dialer on). */
export async function POST() {
  const { admin, error } = await requirePermission("canUseDialer");
  if (error) return error;
  return respond(await issueToken(admin));
}
