import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { doorId } from "@/lib/door/register";
import { findPossibleDuplicates } from "@/lib/door/search";

/** Asked before a new family is saved. A warning only: it never blocks the save. */
export async function POST(req: NextRequest) {
  // door registration creates households AND enters RSVPs: both permissions (President and VP by default)
  const events = await requirePermission("canManageEvents");
  if (events.error) return events.error;
  const { error } = await requirePermission("canManageUsers");
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  return NextResponse.json({ matches: await findPossibleDuplicates(doorId(body.eventId), body) });
}
