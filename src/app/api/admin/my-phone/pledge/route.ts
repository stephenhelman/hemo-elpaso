import { NextRequest, NextResponse } from "next/server";
import { requireBoardMember } from "@/lib/permissions";
import { signPledge } from "@/lib/phone/pledge";

export const dynamic = "force-dynamic";

/** Sign the confidentiality pledge, as yourself. Body: { version, language, name, agreed }. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requireBoardMember();
  if (error) return error;
  const headers = { "Cache-Control": "private, no-store" };
  const result = await signPledge(admin.id, await req.json().catch(() => null));
  if (result.ok) return NextResponse.json(result, { headers });
  const status = result.error === "not_board" ? 403 : result.error === "stale" || result.error === "already_signed" ? 409 : 400;
  return NextResponse.json({ error: result.error }, { status, headers });
}
