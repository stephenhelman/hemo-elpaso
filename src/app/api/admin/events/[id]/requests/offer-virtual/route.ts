import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { offerVirtual } from "@/lib/rsvp/virtual-offer";

const MAX_AT_ONCE = 200;

/**
 * Offer online attendance to requests that don't match a targeted event. Body: { requestIds: string[] }.
 * canTargetEvents (President and Vice President). offerVirtual re-checks every rule for each request.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { admin, error } = await requirePermission("canTargetEvents");
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const requestIds: unknown = body?.requestIds;
  if (!Array.isArray(requestIds) || requestIds.length === 0 || requestIds.length > MAX_AT_ONCE || !requestIds.every((v) => typeof v === "string"))
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  try {
    return NextResponse.json({ results: await offerVirtual({ eventId: params.id, requestIds: requestIds as string[], adminId: admin!.id }) });
  } catch {
    console.error("virtual offer failed");
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
