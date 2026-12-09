import { NextRequest } from "next/server";
import { reply, requireDoorUser } from "@/lib/door/route";
import { household } from "@/lib/door/api";

export const dynamic = "force-dynamic";

/** One family for "who is here?" (ids in the query, nothing personal). Access and fields: lib/door/api.ts. */
export async function GET(req: NextRequest) {
  const { admin, error } = await requireDoorUser();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  return reply(await household(admin, { eventId: sp.get("eventId"), householdId: sp.get("householdId") }));
}
