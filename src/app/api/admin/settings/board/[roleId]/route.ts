import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { removeBoardRole } from "@/lib/board/remove";
import { setSendAsAddress } from "@/lib/board/send-as";
import { hasHiddenChars } from "@/lib/email/hidden-chars";

interface Props {
  params: { roleId: string };
}

export async function PATCH(req: NextRequest, { params }: Props) {
  const { admin, error } = await requirePermission("canAssignBoardRoles");
  if (error) return error;

  const body = await req.json();
  const { fromEmail } = body;
  if (hasHiddenChars(fromEmail)) return NextResponse.json({ error: "email_hidden_chars" }, { status: 400 });

  const updated = await setSendAsAddress({ roleId: params.roleId, fromEmail, actorId: admin!.id });
  if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ boardRole: updated });
}

export async function DELETE(_req: NextRequest, { params }: Props) {
  const { admin, error } = await requirePermission("canAssignBoardRoles");
  if (error) return error;

  const result = await removeBoardRole({ roleId: params.roleId, admin: { id: admin!.id, email: admin!.email } });
  if (!result.ok) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // No allow-list to update: board access is the database role plus an org Google account, so removing the last
  // role ends board access on the person's next request.
  return NextResponse.json({ success: true, demoted: result.demoted });
}
