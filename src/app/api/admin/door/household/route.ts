import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { doorId } from "@/lib/door/register";
import { doorFamily } from "@/lib/door/search";

export const dynamic = "force-dynamic";

/** One family for "who is here?" (ids in the query, nothing personal): names, relationship and age group only. */
export async function GET(req: NextRequest) {
  // door registration creates households AND enters RSVPs: both permissions (President and VP by default)
  const events = await requirePermission("canTargetEvents");
  if (events.error) return events.error;
  const { error } = await requirePermission("canManageUsers");
  if (error) return error;
  const params = new URL(req.url).searchParams;
  const family = await doorFamily(doorId(params.get("eventId")), doorId(params.get("householdId")));
  if (!family) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ family });
}
