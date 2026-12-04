import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { rsvpAtDoor } from "@/lib/door/register";

/** "Add RSVP for this family" at the door. */
export async function POST(req: NextRequest) {
  // door registration creates households AND enters RSVPs: both permissions (President and VP by default)
  const events = await requirePermission("canManageEvents");
  if (events.error) return events.error;
  const { admin, error } = await requirePermission("canManageUsers");
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const r = await rsvpAtDoor({ eventId: body.eventId, householdId: body.householdId, selection: body.selection, actorId: admin!.id });
  if (!r.ok) return NextResponse.json({ error: r.code.toLowerCase(), field: r.field }, { status: r.status });
  return NextResponse.json(r);
}
