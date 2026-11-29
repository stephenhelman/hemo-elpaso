import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { callSummary } from "@/lib/dialer/service";
import { respond } from "@/lib/dialer/respond";

export const dynamic = "force-dynamic";

/** How one of your own calls is going. No phone numbers. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { admin, error } = await requirePermission("canUseDialer");
  if (error) return error;
  return respond(await callSummary(admin, params.id));
}
