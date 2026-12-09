import { NextRequest } from "next/server";
import { reply, requireDoorUser } from "@/lib/door/route";
import { confirmCheckIn, undo } from "@/lib/door/api";

export const dynamic = "force-dynamic";

/**
 * Confirm a check-in (QR scan, guest-list tap, manual button).
 * Body: { rsvpId, eventId, attendeeIds?: string[], guests?: number, headcount?: number, manual? }
 * No attendeeIds/guests = everyone not yet in plus the RSVP's guest count.
 */
export async function POST(req: NextRequest) {
  const { admin, error } = await requireDoorUser();
  if (error) return error;
  return reply(await confirmCheckIn(admin, await req.json().catch(() => ({}))));
}

/** Undo: ?attendeeId= undoes ONE person; ?checkInId= undoes the whole household's check-in. */
export async function DELETE(req: NextRequest) {
  const { admin, error } = await requireDoorUser();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  return reply(await undo(admin, { attendeeId: sp.get("attendeeId"), checkInId: sp.get("checkInId") }));
}
