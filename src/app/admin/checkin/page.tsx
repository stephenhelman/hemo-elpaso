import Link from "next/link";
import { redirect } from "next/navigation";
import { getBoardLocale } from "@/lib/board/locale";
import { prisma } from "@/lib/db";
import { getAdminWithPermissions } from "@/lib/permissions";
import { eventHasEnded } from "@/lib/rsvp/window";
import { isDoorOfficer, staffStatus } from "@/lib/door/access";
import { checkinText } from "@/translation/doorStaff";
import { formatEventDateTime } from "@/lib/datetime";
import AdminCheckinClient from "./AdminCheckinClient";

export const dynamic = "force-dynamic";

/** The door. Officers as before; door staff only with a grant, a signed pledge and on the event's day (lib/door/access.ts). */
export default async function AdminCheckinPage({
  searchParams,
}: {
  searchParams: { event?: string; tab?: string; noPhotos?: string; family?: string };
}) {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  const locale = await getBoardLocale(admin);
  const view = {
    locale,
    initialTab: searchParams.tab === "guests" ? ("guests" as const) : ("scan" as const),
    noPhotosOnly: searchParams.noPhotos === "1",
    highlightRsvpId: searchParams.family ?? null,
  };

  if (!isDoorOfficer(admin, "checkin")) {
    const status = await staffStatus(admin);
    if (status.state === "not_staff") redirect("/admin/dashboard");
    const t = checkinText[locale];
    if (status.state === "open") {
      // one open event: straight to it. Any other id in the address is ignored (the data routes refuse it too).
      const chosen = status.events.find((e) => e.id === searchParams.event) ?? (status.events.length === 1 ? status.events[0] : null);
      return <AdminCheckinClient {...view} key={chosen?.id ?? "pick"} preselectedEventId={chosen?.id ?? null} staffEvents={status.events} canRegister />;
    }
    return (
      <div className="p-4 md:p-8 max-w-2xl">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-3 text-amber-900">
          <h1 className="text-2xl font-display font-bold">{status.state === "no_pledge" ? t.pledgeTitle : t.closedTitle}</h1>
          <p>{status.state === "no_pledge" ? t.pledgeBody : t.closedBody}</p>
          {status.state === "closed" && status.next && <p className="font-semibold">{t.closedNext(formatEventDateTime(status.next, locale))}</p>}
          {status.state === "no_pledge" && (
            <Link href="/admin/my-phone" className="inline-flex px-5 py-3 rounded-full bg-primary text-white font-semibold">{t.pledgeLink}</Link>
          )}
        </div>
      </div>
    );
  }

  // officers keep a finished event selectable for two weeks, to enter paper forms (door staff never reach this list)
  const recent = await prisma.event.findMany({
    where: { status: { notIn: ["draft", "cancelled"] }, eventDate: { gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000), lte: new Date() } },
    select: { id: true, titleEn: true, titleEs: true, eventDate: true, endDate: true, location: true },
    orderBy: { eventDate: "asc" },
  });
  const lateEvents = recent
    .filter((e) => eventHasEnded(e))
    .map((e) => ({ id: e.id, titleEn: e.titleEn, titleEs: e.titleEs, eventDate: e.eventDate.toISOString(), location: e.location }));

  return (
    <AdminCheckinClient
      {...view}
      preselectedEventId={searchParams.event ?? null}
      canRegister={admin.can("canManageUsers")}
      canFinish={admin.can("canViewPHI") && admin.can("canManageUsers")}
      canManageStaff={admin.can("canManageUsers")}
      lateEvents={lateEvents}
    />
  );
}
