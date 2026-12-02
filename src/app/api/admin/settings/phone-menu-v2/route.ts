import { NextRequest, NextResponse } from "next/server";
import { requireAnyPermission, requirePermission } from "@/lib/permissions";
import { actorFor } from "@/lib/email-routing/actor";
import { menuV2View, setMenuV2 } from "@/lib/phone/menu-v2";

export const dynamic = "force-dynamic";

/** The "New phone menu" switch: its state and the preflight. Read by the settings account and the President and Vice President. */
export async function GET() {
  const { error } = await requireAnyPermission(["canManagePhoneRouting", "canSwapPhoneDuty"]);
  if (error) return error;
  return NextResponse.json(await menuV2View(), { headers: { "Cache-Control": "no-store" } });
}

/**
 * Body: { on: boolean }. The settings account only. ON is refused without a valid approved version (409); the preflight comes
 * back as `preflight` and never blocks. Every change is audited and emails the four officers.
 */
export async function PUT(req: NextRequest) {
  const { admin, error } = await requirePermission("canManagePhoneRouting");
  if (error) return error;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || typeof (body as { on?: unknown }).on !== "boolean") return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  const result = await setMenuV2(await actorFor(admin), (body as { on: boolean }).on);
  return result.ok ? NextResponse.json(result) : NextResponse.json(result, { status: 409 });
}
