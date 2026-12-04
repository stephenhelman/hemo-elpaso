import { redirect } from "next/navigation";
import { getAdminWithPermissions } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { withRsvpPeople } from "@/lib/rsvp/capacity";
import { visibleRsvps } from "@/lib/rsvp/virtual-visibility";
import Link from "next/link";
import { Plus } from "lucide-react";
import EventsDisplay from "@/components/admin/EventDisplay";
import { adminEventsTranslation } from "@/translation/adminPages";
import { getBoardLocale } from "@/lib/board/locale";
import { eventRights, withoutTargeting } from "@/lib/events/access";

export default async function AdminEventsPage() {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!admin.can("canViewAdminDashboard")) redirect("/admin/dashboard");

  const locale = await getBoardLocale(admin);
  const t = adminEventsTranslation[locale];

  const events = await prisma.event.findMany({
    orderBy: {
      eventDate: "desc",
    },
    include: {
      _count: {
        // the table and its CSV export both read this count
        select: { rsvps: { where: { cancelledAt: null, ...visibleRsvps(admin.can) } } },
      },
    },
  });

  const rights = eventRights(admin.can);
  const counted = await withRsvpPeople(events);
  // the rows reach the browser: who an event is for goes only to canTargetEvents
  const rows = rights.target ? counted : counted.map((e) => ({ ...withoutTargeting(e), _count: e._count }));

  return (
    <div className="p-4 md:p-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-8">
        <div className="flex-1">
          <h1 className="text-3xl font-display font-bold text-neutral-900 mb-2">
            {t.heading}
          </h1>
          <p className="text-neutral-500">{t.subtitle}</p>
        </div>
        {rights.edit && <Link
          href="/admin/events/new"
          className="flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-primary text-white font-semibold hover:bg-primary-600 transition-colors w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          {t.createEvent}
        </Link>}
      </div>

      <EventsDisplay events={rows} locale={locale} rights={rights} />
    </div>
  );
}
