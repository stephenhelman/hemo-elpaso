import { notFound, redirect } from "next/navigation";
import { getBoardLocale } from "@/lib/board/locale";
import { getAdminWithPermissions } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { isFeatureEnabled } from "@/lib/features";
import EventEditForm from "@/components/admin/EventEditForm";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { getActiveSponsorOptions } from "@/sanity/sponsors";
import EventQuickActions from "@/components/admin/EventQuickActions";
import { DELETE_BLOCKERS, eventRights, isUnusedDraft, withoutTargeting } from "@/lib/events/access";
import { adminEventEditTranslation } from "@/translation/adminPages";

interface Props {
  params: { id: string };
}

export default async function EditEventPage({ params }: Props) {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!admin.can("canEditEvents")) redirect("/admin/dashboard");
  const locale = await getBoardLocale(admin);

  const rights = eventRights(admin.can);
  const found = await prisma.event.findUnique({
    where: { id: params.id },
    include: { targeting: rights.target, _count: { select: DELETE_BLOCKERS } },
  });

  if (!found) notFound();
  const { _count, ...row } = found;
  // The form's props reach the browser: without canTargetEvents nothing about who the event is for goes with them.
  const event = rights.target ? row : withoutTargeting(row);
  const canDelete = rights.target || isUnusedDraft({ status: row.status, _count });
  const t = adminEventEditTranslation[locale];
  const sponsorOptions = await getActiveSponsorOptions();

  return (
    <div className="p-4 md:p-8">
      <div className=" mb-8">
        <div className="mb-8">
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900 transition-colors mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Events
          </Link>
          <h1 className="text-3xl font-display font-bold text-neutral-900 mb-2">
            Edit Event
          </h1>
          <p className="text-neutral-500">
            {rights.target ? t.subtitle : t.subtitleDetails}
          </p>
        </div>

        <EventQuickActions eventId={event.id} rights={rights} />
      </div>

      <EventEditForm event={event} locale={locale} sponsorOptions={sponsorOptions} recordingsOn={await isFeatureEnabled("recordings")} canTarget={rights.target} canDelete={canDelete} />
    </div>
  );
}
