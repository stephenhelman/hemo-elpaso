import { NextRequest } from "next/server";
import { reply, requireDoorUser } from "@/lib/door/route";
import { resolveQr } from "@/lib/door/api";

export const dynamic = "force-dynamic";

/** Resolve a scanned QR to its RSVP for this event. No diagnoses, no contact details. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requireDoorUser();
  if (error) return error;
  return reply(await resolveQr(admin, await req.json().catch(() => ({}))));
}
