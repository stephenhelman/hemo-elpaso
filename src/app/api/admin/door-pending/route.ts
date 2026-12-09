import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { reply } from "@/lib/door/route";
import { findByCode } from "@/lib/door/pending";

export const dynamic = "force-dynamic";

/** A ticket code to its household. President and Vice President only. */
export async function POST(req: NextRequest) {
  const phi = await requirePermission("canViewPHI");
  if (phi.error) return phi.error;
  const { admin, error } = await requirePermission("canManageUsers");
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  return reply(await findByCode(admin!, body.eventId, body.code));
}
