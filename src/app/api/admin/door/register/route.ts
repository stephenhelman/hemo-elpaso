import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { registerAtDoor } from "@/lib/door/register";

/** A new family at the door: registration and RSVP in one save. */
export async function POST(req: NextRequest) {
  // door registration creates households AND enters RSVPs: both permissions (President and VP by default)
  const events = await requirePermission("canManageEvents");
  if (events.error) return events.error;
  const { admin, error } = await requirePermission("canManageUsers");
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const r = await registerAtDoor({ eventId: body.eventId, input: body, actorId: admin!.id, canViewPHI: admin!.can("canViewPHI") });
  if (!r.ok) return NextResponse.json({ error: r.code.toLowerCase(), field: r.field }, { status: r.status });
  return NextResponse.json(r, { status: r.repeated ? 200 : 201 });
}
