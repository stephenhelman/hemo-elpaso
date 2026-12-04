import { cleanSponsorIds } from "@/lib/events/sponsor-ids";
import { eventRequestSettings, virtualLinksMissing } from "@/lib/rsvp/event-settings";
import { isFeatureEnabled } from "@/lib/features";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/permissions";
import { AuditAction } from "@prisma/client";
import { generateInvitations } from "@/lib/invitations/generate";
import { eventTextFields } from "@/lib/events/text-fields";
import { deleteEventStorage } from "@/lib/events/storage";
import { cleanAgeGroups } from "@/lib/households/constants";
import { acceptedInput, DELETE_BLOCKERS, editorMayEdit, eventRights, isUnusedDraft, withoutTargeting } from "@/lib/events/access";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { admin, error } = await requirePermission("canEditEvents");
    if (error) return error;

    // Without canTargetEvents, status and targeting in the request are ignored: what is stored stays.
    const rights = eventRights(admin!.can);
    const body = acceptedInput(rights, await request.json());
    if (body.endDate && new Date(body.endDate) <= new Date(body.eventDate)) {
      return NextResponse.json({ error: "The end must be after the start" }, { status: 400 });
    }

    const text = eventTextFields(body);
    if (!text.ok) return NextResponse.json({ error: text.error }, { status: 400 });

    const current = await prisma.event.findUnique({ where: { id: params.id }, select: { status: true, virtualEnabled: true, meetUrl: true, youtubeUrl: true } });
    if (!current) return NextResponse.json({ error: "Event not found" }, { status: 404 });
    if (!rights.target && !editorMayEdit(current.status)) return NextResponse.json({ error: "status_locked" }, { status: 403 });
    const settings = eventRequestSettings(body, { recordingsOn: await isFeatureEnabled("recordings"), current });
    if (!settings.ok) return NextResponse.json({ error: settings.error }, { status: 400 });
    if (virtualLinksMissing({ virtualEnabled: settings.data.virtualEnabled ?? current.virtualEnabled, meetUrl: settings.data.meetUrl === undefined ? current.meetUrl : settings.data.meetUrl, youtubeUrl: settings.data.youtubeUrl === undefined ? current.youtubeUrl : settings.data.youtubeUrl })) {
      return NextResponse.json({ error: "Add both the Google Meet link and the YouTube link before turning on virtual attendance." }, { status: 400 });
    }

    const updatedEvent = await prisma.event.update({
      where: { id: params.id },
      data: {
        ...text.data,
        eventDate: new Date(body.eventDate),
        endDate: body.endDate ? new Date(body.endDate) : null,
        location: body.location,
        maxCapacity: body.maxCapacity || null,
        rsvpDeadline: body.rsvpDeadline ? new Date(body.rsvpDeadline) : null,
        status: body.status,
        category: body.category,
        targetAudience: body.targetAudience,
        language: body.language,
        isPriority: body.isPriority,
        liveEnabled: body.liveEnabled,
        ...(body.isRecorded !== undefined && { isRecorded: body.isRecorded === true }),
        ...settings.data,
        ...(cleanSponsorIds(body.sponsorSanityIds) !== undefined && { sponsorSanityIds: cleanSponsorIds(body.sponsorSanityIds) }),
        ...(body.eventCost !== undefined && { eventCost: body.eventCost }),
      },
    });

    // Targeting is only touched when the form sends it.
    if (Array.isArray(body.targetConditions)) {
      const ages = cleanAgeGroups(body.targetAgeGroups);
      await prisma.eventTargeting.upsert({
        where: { eventId: updatedEvent.id },
        update: { targetConditions: body.targetConditions, ...(ages ? { targetAgeGroups: ages } : {}) },
        create: {
          eventId: updatedEvent.id,
          targetConditions: body.targetConditions,
          targetAgeGroups: ages ?? [],
          targetInterests: [],
        },
      });
    }

    // Matching on publish and after edits: adds new matches as pending, never re-sends. Only a canTargetEvents holder
    // runs it, so an editor's change to a published event never invites anyone.
    if (rights.target && updatedEvent.status === "published") {
      const trigger = current.status === "published" ? "edit" : "publish";
      await generateInvitations(updatedEvent.id, { trigger, byBoardUserId: admin!.id }).catch(() => undefined);
    }

    await prisma.auditLog.create({
      data: {
        patientId: admin!.id,
        action: AuditAction.EVENT_UPDATED,
        resourceType: "Event",
        resourceId: updatedEvent.id,
        details: `Updated event: ${updatedEvent.titleEn}`,
      },
    });

    return NextResponse.json(rights.target ? updatedEvent : withoutTargeting(updatedEvent));
  } catch (error) {
    console.error("Event update error:", error);
    return NextResponse.json(
      { error: "Failed to update event" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { admin, error } = await requirePermission("canEditEvents");
    if (error) return error;

    const event = await prisma.event.findUnique({ where: { id: params.id }, include: { _count: { select: DELETE_BLOCKERS } } });
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    // Deleting takes the RSVPs, check-ins and invitations with it: an editor may only delete a draft that has none.
    if (!eventRights(admin!.can).target && !isUnusedDraft(event)) {
      return NextResponse.json({ error: "delete_locked" }, { status: 403 });
    }

    // Storage first, then the rows: the rows are how we know what the folders are. A storage failure is logged
    // (ids and counts only) and does not block the delete, so the board can finish; the run log tells us what to retry.
    const removed = await deleteEventStorage(params.id);

    await prisma.event.delete({ where: { id: params.id } });

    await prisma.auditLog.create({
      data: {
        patientId: admin!.id,
        action: AuditAction.EVENT_DELETED,
        resourceType: "Event",
        resourceId: params.id,
        details: `Deleted event: ${event.titleEn} (${removed.deleted} stored files removed${removed.failed.length ? `, ${removed.failed.length} folder(s) failed: ${removed.failed.join(", ")}` : ""})`,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Event delete error:", error);
    return NextResponse.json(
      { error: "Failed to delete event" },
      { status: 500 },
    );
  }
}
