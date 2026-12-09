import { formatEventDate, formatEventTime } from "@/lib/datetime";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAdminWithPermissions } from "@/lib/permissions";
import SignInSheet from "@/components/admin/SignInSheet";
import PrintButton from "@/components/admin/PrintButton";
import { getBoardLocale } from "@/lib/board/locale";
import { doorAccess } from "@/lib/door/access";
import { signInSheet } from "@/lib/door/sheet";
import { sheetText } from "@/translation/doorStaff";

export const dynamic = "force-dynamic";

/**
 * Printable sign-in sheet for an event: officers, and door staff inside the event's window (lib/door/access.ts). What
 * it holds: lib/door/sheet.ts. No diagnoses, emails or addresses.
 */
export default async function EventPrintPage({ params }: { params: { id: string } }) {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  const access = await doorAccess(admin, "checkin", params.id);
  if (!access.ok) redirect(`/admin/checkin?event=${encodeURIComponent(params.id)}`); // the page says why
  const locale = await getBoardLocale(admin);

  const sheet = await signInSheet(params.id, { userId: admin.id, staff: access.mode === "staff", locale });
  if (!sheet) notFound();
  const { event, attendees, totals } = sheet;

  const d = new Date(event.eventDate);
  const dateLine = `${formatEventDate(d, locale)} · ${formatEventTime(d, locale)}`; // Mountain Time

  return (
    <div className="p-4 md:p-8 bg-neutral-100 min-h-screen">
      <div className="no-print max-w-[8.5in] mx-auto mb-4 flex items-center justify-between">
        <Link href={access.mode === "officer" ? `/admin/events/${event.id}/attendees` : `/admin/checkin?event=${event.id}`} className="inline-flex items-center gap-2 min-h-11 text-neutral-600 hover:text-neutral-900 text-sm">
          <ArrowLeft className="w-4 h-4" /> {sheetText[locale].back}
        </Link>
        <PrintButton />
      </div>
      <SignInSheet locale={locale} totals={totals} title={locale === "es" ? event.titleEs : event.titleEn} dateLine={dateLine} location={event.location} attendees={attendees} />
    </div>
  );
}
