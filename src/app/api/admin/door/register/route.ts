import { NextRequest } from "next/server";
import { reply, requireDoorUser } from "@/lib/door/route";
import { register } from "@/lib/door/api";

export const dynamic = "force-dynamic";

/** Access and the shape of the answer: lib/door/api.ts. POST so names and numbers never sit in a URL. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requireDoorUser();
  if (error) return error;
  return reply(await register(admin, await req.json().catch(() => ({}))));
}
