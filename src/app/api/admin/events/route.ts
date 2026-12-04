import { cleanSponsorIds } from "@/lib/events/sponsor-ids";
import { eventRequestSettings, virtualLinksMissing } from "@/lib/rsvp/event-settings";
import { isFeatureEnabled } from "@/lib/features";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/permissions";
import { AuditAction } from "@prisma/client";
import { eventTextFields } from "@/lib/events/text-fields";
import { EVENT_SLUG_ERROR, isValidEventSlug } from "@/lib/events/slug";
import { cleanAgeGroups } from "@/lib/households/constants";
import { acceptedInput, eventRights, withoutTargeting } from "@/lib/events/access";

export async function GET() {
  const { admin, error } = await requirePermission("canViewAdminDashboard");
  if (error) return error;

  const events = await prisma.event.findMany({ orderBy: { eventDate: "desc" } });

  // Who an event is for is never listed here: only the edit page of a canTargetEvents holder reads it.
  return NextResponse.json(events.map(withoutTargeting));
}

export async function POST(req: NextRequest) {
  const { admin, error } = await requirePermission("canEditEvents");
  if (error) return error;

  const rights = eventRights(admin!.can);
  const body = acceptedInput(rights, await req.json());
  // The only place an event's web address is written: editing an event never changes it.
  if (!isValidEventSlug(body.slug)) return NextResponse.json({ error: EVENT_SLUG_ERROR }, { status: 400 });
  if (body.endDate && new Date(body.endDate) <= new Date(body.eventDate)) {
    return NextResponse.json({ error: "The end must be after the start" }, { status: 400 });
  }

  const text = eventTextFields(body);
  if (!text.ok) return NextResponse.json({ error: text.error }, { status: 400 });

  const settings = eventRequestSettings(body, { recordingsOn: await isFeatureEnabled("recordings") });
  if (!settings.ok) return NextResponse.json({ error: settings.error }, { status: 400 });
  if (virtualLinksMissing({ virtualEnabled: settings.data.virtualEnabled ?? false, meetUrl: settings.data.meetUrl ?? null, youtubeUrl: settings.data.youtubeUrl ?? null })) {
    return NextResponse.json({ error: "Add both the Google Meet link and the YouTube link before turning on virtual attendance." }, { status: 400 });
  }

  const event = await prisma.event.create({
    data: {
      slug: body.slug,
      ...text.data,
      eventDate: new Date(body.eventDate),
      endDate: body.endDate ? new Date(body.endDate) : null,
      location: body.location,
      maxCapacity: body.maxCapacity || null,
      rsvpDeadline: body.rsvpDeadline ? new Date(body.rsvpDeadline) : null,
      status: "draft", // always: publishing is a separate step, for canTargetEvents
      category: body.category || "FAMILY_SUPPORT",
      targetAudience: body.targetAudience || "all",
      language: body.language || "both",
      isPriority: body.isPriority || false,
      liveEnabled: body.liveEnabled || false,
      ...settings.data,
      isRecorded: body.isRecorded === true,
      createdBy: admin!.email,
      sponsorSanityIds: cleanSponsorIds(body.sponsorSanityIds) ?? [],
      targeting: {
        create: {
          targetConditions: Array.isArray(body.targetConditions) ? body.targetConditions : [],
          targetAgeGroups: cleanAgeGroups(body.targetAgeGroups) ?? [],
          targetInterests: [],
        },
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      patientId: admin!.id,
      action: AuditAction.EVENT_CREATED,
      resourceType: "Event",
      resourceId: event.id,
      details: `Created event: ${event.titleEn}`,
    },
  });

  revalidatePath("/admin/events");
  return NextResponse.json(rights.target ? event : withoutTargeting(event), { status: 201 });
}
