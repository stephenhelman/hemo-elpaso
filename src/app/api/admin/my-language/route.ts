import { NextRequest, NextResponse } from "next/server";
import { requireBoardSession } from "@/lib/permissions";
import { saveBoardLanguage } from "@/lib/board/language-save";

export const dynamic = "force-dynamic";

/** Save the signed-in person's own language. Body: { language: "en" | "es" }. No id is read. */
export async function PUT(req: NextRequest) {
  const { admin, error } = await requireBoardSession();
  if (error) return error;
  try {
    const body = await req.json().catch(() => null);
    const result = await saveBoardLanguage(admin.id, body?.language);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("board language save failed", { error: e instanceof Error ? e.name : "unknown" });
    return NextResponse.json({ error: "generic" }, { status: 500 });
  }
}
