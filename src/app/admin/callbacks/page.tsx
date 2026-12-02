import { redirect } from "next/navigation";
import { getAdminWithPermissions, isBoardMember } from "@/lib/permissions";
import { getBoardLocale } from "@/lib/board/locale";
import { isFeatureEnabled } from "@/lib/features";
import { callbackList } from "@/lib/phone/callbacks";
import CallbacksClient from "./CallbacksClient";

export const dynamic = "force-dynamic";

/** The calls this board member was asked to return. No number, no caller, no recording (lib/phone/callbacks.ts CallbackItem). */
export default async function CallbacksPage() {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!isBoardMember(admin)) redirect("/admin/dashboard");
  const locale = await getBoardLocale(admin);
  return <CallbacksClient items={await callbackList(admin.id)} dialerOn={await isFeatureEnabled("phone_dialer")} locale={locale} />;
}
