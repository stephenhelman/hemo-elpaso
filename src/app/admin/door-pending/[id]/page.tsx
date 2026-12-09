import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getBoardLocale } from "@/lib/board/locale";
import { getAdminWithPermissions } from "@/lib/permissions";
import { healthSection, mayFinishRegistrations } from "@/lib/door/pending";
import { pendingText } from "@/translation/doorStaff";
import FinishForm from "./FinishForm";

export const dynamic = "force-dynamic";

/** One family's health section. President and Vice President only. */
export default async function FinishRegistrationPage({ params }: { params: { id: string } }) {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!mayFinishRegistrations(admin)) redirect("/admin/dashboard");
  const family = await healthSection(admin, params.id);
  if (!family) notFound();
  const locale = await getBoardLocale(admin);
  const t = pendingText[locale];
  const back = `/admin/door-pending${family.eventId ? `?event=${family.eventId}` : ""}`;

  return (
    <div className="p-4 md:p-8 max-w-3xl space-y-4">
      <Link href={back} className="inline-flex items-center gap-2 min-h-11 text-neutral-600 hover:text-neutral-900">
        <ArrowLeft className="w-4 h-4" /> {t.back}
      </Link>
      <div>
        <h1 className="text-3xl font-display font-bold text-neutral-900">{family.name}</h1>
        <p className="text-neutral-600">{family.code ? `${family.code} · ` : ""}{family.finished ? t.finished : t.pending}</p>
        <p className="mt-2 text-sm text-neutral-600">{t.who}</p>
      </div>
      <FinishForm family={family} locale={locale} back={back} />
    </div>
  );
}
