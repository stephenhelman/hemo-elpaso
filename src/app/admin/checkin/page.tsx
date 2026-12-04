import { redirect } from "next/navigation";
import { getBoardLocale } from "@/lib/board/locale";
import { prisma } from "@/lib/db";
import { getAdminWithPermissions } from "@/lib/permissions";
import { doorIsOpen, eventHasEnded } from "@/lib/rsvp/window";
import AdminCheckinClient from "./AdminCheckinClient";

export default async function AdminCheckinPage({
  searchParams,
}: {
  searchParams: { event?: string; tab?: string; noPhotos?: string; family?: string };
}) {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!admin.can("canTargetEvents")) redirect("/");

  const locale = await getBoardLocale(admin);
  // an event that ran late stays selectable here while it is still open at the door
  const recent = await prisma.event.findMany({
    where: { status: "published", eventDate: { gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000), lte: new Date() } },
    select: { id: true, titleEn: true, titleEs: true, eventDate: true, endDate: true, location: true, status: true },
    orderBy: { eventDate: "asc" },
  });
  const lateEvents = recent
    .filter((e) => eventHasEnded(e) && doorIsOpen(e))
    .map((e) => ({ id: e.id, titleEn: e.titleEn, titleEs: e.titleEs, eventDate: e.eventDate.toISOString(), location: e.location }));

  return (
    <AdminCheckinClient
      locale={locale}
      preselectedEventId={searchParams.event ?? null}
      initialTab={searchParams.tab === "guests" ? "guests" : "scan"}
      noPhotosOnly={searchParams.noPhotos === "1"}
      canRegister={admin.can("canManageUsers")}
      lateEvents={lateEvents}
      highlightRsvpId={searchParams.family ?? null}
    />
  );
}
