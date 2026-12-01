import { redirect } from "next/navigation";
import { getAdminWithPermissions } from "@/lib/permissions";
import { getBoardLocale } from "@/lib/board/locale";
import { voicemailView } from "@/lib/phone/voicemail-board";
import VoicemailsClient from "./VoicemailsClient";

export const dynamic = "force-dynamic";

export default async function VoicemailsPage() {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!admin.can("canListenVoicemail")) redirect("/admin/dashboard");
  const locale = await getBoardLocale(admin);
  return <VoicemailsClient view={await voicemailView()} locale={locale} />;
}
