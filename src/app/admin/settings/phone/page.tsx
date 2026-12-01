import { redirect } from "next/navigation";
import { getAdminWithPermissions } from "@/lib/permissions";
import { getBoardLocale } from "@/lib/board/locale";
import { phoneView } from "@/lib/phone/view";
import PhoneClient from "./PhoneClient";

export const dynamic = "force-dynamic";

export default async function PhoneSettingsPage() {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  const canManage = admin.can("canManagePhoneRouting");
  if (!canManage && !admin.can("canSwapPhoneDuty")) redirect("/admin/dashboard");
  const locale = await getBoardLocale(admin);
  return <PhoneClient view={await phoneView(canManage)} canManage={canManage} locale={locale} />;
}
