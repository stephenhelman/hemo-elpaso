import { NextRequest } from "next/server";
import { reply, requireDoorUser } from "@/lib/door/route";
import { checkedInFeed } from "@/lib/door/api";

export const dynamic = "force-dynamic";

/** Check-ins for the console's "checked in" list (names + headcount only). */
export async function GET(_req: NextRequest, { params }: { params: { eventId: string } }) {
  const { admin, error } = await requireDoorUser();
  if (error) return error;
  return reply(await checkedInFeed(admin, params.eventId));
}
