import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { doorId } from "@/lib/door/register";
import { searchFamilies } from "@/lib/door/search";

/** Door search. POST so a name or number never sits in a URL or an access log. Display fields only. */
export async function POST(req: NextRequest) {
  // door registration creates households AND enters RSVPs: both permissions (President and VP by default)
  const events = await requirePermission("canTargetEvents");
  if (events.error) return events.error;
  const { error } = await requirePermission("canManageUsers");
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  return NextResponse.json({ families: await searchFamilies(doorId(body.eventId), body.q) });
}
