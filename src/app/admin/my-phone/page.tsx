import { redirect } from "next/navigation";
import { getAdminWithPermissions, isBoardMember } from "@/lib/permissions";
import { getBoardLocale } from "@/lib/board/locale";
import { myPhoneView } from "@/lib/phone/members";
import MyPhoneClient from "./MyPhoneClient";

export const dynamic = "force-dynamic";

/** A board member's own phone line settings and pledge. */
export default async function MyPhonePage() {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!isBoardMember(admin)) redirect("/admin/dashboard");
  const locale = await getBoardLocale(admin);
  return <MyPhoneClient view={await myPhoneView(admin.id)} locale={locale} />;
}
