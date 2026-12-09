import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { reply } from "@/lib/door/route";
import { finishHealth } from "@/lib/door/pending";

export const dynamic = "force-dynamic";

/** Save one family's health answers and mark them finished. President and Vice President only. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const phi = await requirePermission("canViewPHI");
  if (phi.error) return phi.error;
  const { admin, error } = await requirePermission("canManageUsers");
  if (error) return error;
  return reply(await finishHealth(admin!, params.id, await req.json().catch(() => ({}))));
}
