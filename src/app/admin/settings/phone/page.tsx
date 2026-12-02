import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminWithPermissions } from "@/lib/permissions";
import { getBoardLocale } from "@/lib/board/locale";
import { phoneView } from "@/lib/phone/view";
import { closedView } from "@/lib/phone/closed";
import { currentMenu } from "@/lib/phone/menu/store";
import { phoneMenuText } from "@/translation/phoneMenu";
import ClosedCard from "./ClosedCard";
import PhoneClient from "./PhoneClient";

export const dynamic = "force-dynamic";

export default async function PhoneSettingsPage() {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  const canManage = admin.can("canManagePhoneRouting");
  if (!canManage && !admin.can("canSwapPhoneDuty")) redirect("/admin/dashboard");
  const locale = await getBoardLocale(admin);
  const [view, menu, closed] = await Promise.all([phoneView(canManage), currentMenu(), closedView()]);
  const t = phoneMenuText[locale];
  const menuCard = (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <h3 className="text-lg font-semibold text-neutral-900">{t.title}</h3>
      <p className="mt-1 text-sm text-neutral-700">{menu ? t.cardVersion.replace("{number}", String(menu.number)) : t.none}</p>
      <p className="mt-1 text-sm text-neutral-600">{t.notLive}</p>
      <Link href="/admin/settings/phone/menu" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">{t.view}</Link>
    </section>
  );
  return <PhoneClient view={view} canManage={canManage} locale={locale} menuCard={menuCard} closedCard={<ClosedCard view={closed} locale={locale} />} />;
}
