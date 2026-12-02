import { NextRequest, NextResponse } from "next/server";
import { requireAnyPermission } from "@/lib/permissions";
import { actorFor } from "@/lib/email-routing/actor";
import { clearClosed, closedView, setClosed } from "@/lib/phone/closed";

export const dynamic = "force-dynamic";

/** The closed switch is the settings account's and the President's and Vice President's: no approval, officers are emailed. */
export async function GET() {
  const { error } = await requireAnyPermission(["canManagePhoneRouting", "canSwapPhoneDuty"]);
  if (error) return error;
  return NextResponse.json(await closedView());
}

/** Body: { endDate: "YYYY-MM-DD" }, tomorrow to 14 days from today (El Paso). */
export async function PUT(req: NextRequest) {
  const { admin, error } = await requireAnyPermission(["canManagePhoneRouting", "canSwapPhoneDuty"]);
  if (error) return error;
  const body = await req.json().catch(() => null);
  const result = await setClosed(await actorFor(admin), body && typeof body === "object" ? (body as { endDate?: unknown }).endDate : undefined);
  return result.ok ? NextResponse.json({ ok: true, noticeSent: true }) : NextResponse.json(result, { status: 400 });
}

export async function DELETE() {
  const { admin, error } = await requireAnyPermission(["canManagePhoneRouting", "canSwapPhoneDuty"]);
  if (error) return error;
  const result = await clearClosed(await actorFor(admin));
  return result.ok ? NextResponse.json({ ok: true, noticeSent: true }) : NextResponse.json(result, { status: 409 });
}
