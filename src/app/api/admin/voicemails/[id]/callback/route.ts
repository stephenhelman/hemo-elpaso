import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { assignCallback, unassignCallback, type AssignError } from "@/lib/phone/callbacks";

export const dynamic = "force-dynamic";

const STATUS: Record<AssignError, number> = { bad_request: 400, not_found: 404, no_number: 409, not_callable: 409, not_eligible: 409, dialer_off: 409, line_off: 409 };

/** Hand this voicemail's callback to a board member (or to someone else). Body: { assigneeId }. President and Vice President. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { admin, error } = await requirePermission("canListenVoicemail");
  if (error) return error;
  const body = await req.json().catch(() => null);
  const result = await assignCallback(params.id, body?.assigneeId, admin.id);
  return result.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: result.error }, { status: STATUS[result.error] });
}

/** Take the callback back. */
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const { admin, error } = await requirePermission("canListenVoicemail");
  if (error) return error;
  return (await unassignCallback(params.id, admin.id)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
