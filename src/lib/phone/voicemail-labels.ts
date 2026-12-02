/**
 * The names voicemails are listed under, for several rows at once (one read for all the menu versions they used). Shared by
 * the President and Vice President's list and by the callbacks an assignee sees. Labels only: no caller data.
 */
import { prisma } from "@/lib/db";
import { checkMenu, type MenuDefinition } from "./menu/definition";
import { voicemailLabel, type Label } from "./voicemail-label";

export async function voicemailLabels(rows: { id: string; mailbox: string; menuVersionId: string | null }[]): Promise<Map<string, Label>> {
  const versionIds = Array.from(new Set(rows.map((r) => r.menuVersionId).filter((x): x is string => !!x)));
  const versions = new Map<string, MenuDefinition | null>();
  if (versionIds.length) {
    for (const v of await prisma.phoneMenuVersion.findMany({ where: { id: { in: versionIds } }, select: { id: true, definition: true } })) {
      const checked = checkMenu(v.definition, "complete");
      versions.set(v.id, checked.ok ? checked.menu : null);
    }
  }
  return new Map(rows.map((r) => [r.id, voicemailLabel(r, r.menuVersionId ? versions.get(r.menuVersionId) : null)]));
}
