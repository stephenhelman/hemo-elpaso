import { NextRequest, NextResponse } from "next/server";
import { requireBoardMember } from "@/lib/permissions";
import { myPhoneView, saveMySettings } from "@/lib/phone/members";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };

/** The signed-in board member's own phone settings, numbers masked. */
export async function GET() {
  const { admin, error } = await requireBoardMember();
  if (error) return error;
  return NextResponse.json(await myPhoneView(admin.id), { headers });
}

/** Save them. Body: { speaksEn, speaksEs, available, hours, ringNumberId }. Always the caller's own: no id is read. */
export async function PUT(req: NextRequest) {
  const { admin, error } = await requireBoardMember();
  if (error) return error;
  const result = await saveMySettings(admin.id, await req.json().catch(() => null));
  if (result.ok) return NextResponse.json({ ok: true }, { headers });
  return NextResponse.json({ error: result.error }, { status: result.error === "not_board" ? 403 : 400, headers });
}
