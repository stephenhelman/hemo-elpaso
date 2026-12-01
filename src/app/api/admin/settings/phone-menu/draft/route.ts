import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { createDraft, discardDraft, saveDraft } from "@/lib/phone/menu/drafts";
import { menuRespond } from "@/lib/phone/menu/respond";

export const dynamic = "force-dynamic";

/** Start a draft from the current version or an earlier one. Body: { fromId }. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requirePermission("canManagePhoneRouting");
  if (error) return error;
  const body = await req.json().catch(() => null);
  return menuRespond(await createDraft(admin.id, body?.fromId));
}

/** Save the draft. Body: { versionId, revision, definition }. */
export async function PUT(req: NextRequest) {
  const { admin, error } = await requirePermission("canManagePhoneRouting");
  if (error) return error;
  const body = await req.json().catch(() => null);
  return menuRespond(await saveDraft(admin.id, body));
}

/** Discard the draft, for good. Body: { versionId }. */
export async function DELETE(req: NextRequest) {
  const { admin, error } = await requirePermission("canManagePhoneRouting");
  if (error) return error;
  const body = await req.json().catch(() => null);
  return menuRespond(await discardDraft(admin.id, body?.versionId));
}
