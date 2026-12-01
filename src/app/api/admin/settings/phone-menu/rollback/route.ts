import { NextRequest } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { actorFor } from "@/lib/email-routing/actor";
import { rollBack } from "@/lib/phone/menu/approval";
import { menuRespond } from "@/lib/phone/menu/respond";

export const dynamic = "force-dynamic";

/** Go back one version (President or Vice President; nobody approves it). Body: { currentId }: the version they were looking at. */
export async function POST(req: NextRequest) {
  const { admin, error } = await requirePermission("canRollBackPhoneMenu");
  if (error) return error;
  const body = await req.json().catch(() => null);
  return menuRespond(await rollBack(await actorFor(admin), body));
}
