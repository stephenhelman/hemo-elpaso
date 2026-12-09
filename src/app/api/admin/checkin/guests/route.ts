import { NextRequest } from "next/server";
import { reply, requireDoorUser } from "@/lib/door/route";
import { guestList } from "@/lib/door/api";

export const dynamic = "force-dynamic";

/** Guest list. Door staff get masked numbers and no age groups: lib/door/api.ts. */
export async function GET(req: NextRequest) {
  const { admin, error } = await requireDoorUser();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  return reply(await guestList(admin, { eventId: sp.get("eventId") ?? "", q: sp.get("q") ?? "", noPhotos: sp.get("noPhotos") === "1", pin: sp.get("pin") }));
}
