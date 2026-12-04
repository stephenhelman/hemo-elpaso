/**
 * "The event is over" for RSVP/QR/past-event purposes: Event.endDate when set,
 * otherwise start + 12h (events created before endDate existed, or without one).
 * Pure functions: safe to import from client components.
 */
import { SITE_PHONE } from "@/lib/site";
import { siteDateKey, siteDayRangeUtc } from "@/lib/datetime";

const DEFAULT_LENGTH_MS = 12 * 60 * 60 * 1000;

type EventTimes = { eventDate: Date | string; endDate?: Date | string | null };

export const eventEndsAt = (e: EventTimes): Date =>
  e.endDate ? new Date(e.endDate) : new Date(new Date(e.eventDate).getTime() + DEFAULT_LENGTH_MS);

export const eventHasEnded = (e: EventTimes, now = new Date()): boolean =>
  now >= eventEndsAt(e);

/**
 * Door registration (board screens only) stays open past a late-running event: until the later of the event's end and
 * midnight El Paso time on its last day. Public pages keep using eventHasEnded.
 */
export function doorClosesAt(e: EventTimes): Date {
  const end = eventEndsAt(e);
  const midnight = siteDayRangeUtc(siteDateKey(e.endDate ?? e.eventDate)).end;
  return end > midnight ? end : midnight;
}

/** No lower bound: families may be entered before the event starts. The event must be published. */
export const doorIsOpen = (e: EventTimes & { status: string }, now = new Date()): boolean =>
  e.status === "published" && now < doorClosesAt(e);

/** Shown when an event is full or registration closed. */
export const CALL_US_PHONE: string = SITE_PHONE.dashed;
