"use client";

import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import {
  Camera,
  Users,
  CheckCircle,
  ArrowLeft,
} from "lucide-react";
import QrScanner from "@/components/admin/QrScanner";
import GuestList from "@/components/admin/GuestList";
import { doorTranslation } from "@/translation/door";
import { Lang } from "@/types";
import { formatEventDate } from "@/lib/datetime";
import { checkinText } from "@/translation/doorStaff";
import type { DoorEvent } from "@/lib/door/access";

interface Props {
  locale: Lang;
  preselectedEventId: string | null;
  initialTab?: "scan" | "guests";
  noPhotosOnly?: boolean;
  /** Door registration needs canTargetEvents (this page) and canManageUsers. */
  canRegister?: boolean;
  /** Ended by the public rule but still open at the door: the public events list no longer has them. */
  lateEvents?: { id: string; titleEn: string; titleEs: string; eventDate: string; location: string }[];
  /** The RSVP just saved at the door. */
  highlightRsvpId?: string | null;
  /** Set for a door staff member: the only events they may work, chosen on the server. */
  staffEvents?: DoorEvent[];
  canFinish?: boolean;
  canManageStaff?: boolean;
}

export default function AdminCheckinClient({ locale, preselectedEventId, initialTab = "scan", noPhotosOnly = false, canRegister = false, lateEvents = [], highlightRsvpId = null, staffEvents, canFinish = false, canManageStaff = false }: Props) {
  const t = checkinText[locale];
  const staff = !!staffEvents;
  const title = (e: { titleEn: string; titleEs: string }) => (locale === "es" ? e.titleEs : e.titleEn);
  const [events, setEvents] = useState<any[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<string | null>(
    preselectedEventId,
  );
  const [checkIns, setCheckIns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEventData, setSelectedEventData] = useState<any>(null);
  const [totals, setTotals] = useState<any>(null);
  const [tab, setTab] = useState<"scan" | "guests">(initialTab);

  useEffect(() => {
    if (staffEvents) {
      setEvents(staffEvents);
      setSelectedEventData(staffEvents.find((e) => e.id === preselectedEventId) ?? null);
      setLoading(false);
      return;
    }
    // Fetch upcoming events
    fetch("/api/events")
      .then((res) => res.json())
      .then((data) => {
        const list = [...lateEvents, ...((data.upcoming || []) as typeof lateEvents).filter((e) => !lateEvents.some((l) => l.id === e.id))];
        setEvents(list);

        // If preselected, find and set the event data
        if (preselectedEventId) {
          const event = list.find((e) => e.id === preselectedEventId);
          setSelectedEventData(event);
        }

        setLoading(false);
      });
  }, [preselectedEventId]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadFeed = useCallback(() => {
    if (!selectedEvent) return;
    fetch(`/api/admin/checkin/${selectedEvent}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setCheckIns(data.checkIns || []);
        setTotals(data.totals ?? null);
      })
      .catch(() => {});
  }, [selectedEvent]);
  useEffect(loadFeed, [loadFeed]);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-neutral-500">{t.loading}</p>
        </div>
      </div>
    );
  }

  // Show event selection ONLY if no event is preselected
  if (!selectedEvent) {
    return (
      <div className="p-4 md:p-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-display font-bold text-neutral-900 mb-2">
              {t.title}
            </h1>
            <p className="text-neutral-500">{t.pick}</p>
          </div>

          <div className="space-y-4">
            <h2 className="font-display font-bold text-neutral-900 text-xl mb-4">
              {t.selectEvent}
            </h2>
            {events.length === 0 ? (
              <div className="bg-white rounded-xl border border-neutral-200 p-12 text-center">
                <Camera className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                <p className="text-neutral-400">{t.noEvents}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {events.map((event) => (
                  <button
                    key={event.id}
                    onClick={() => {
                      setSelectedEvent(event.id);
                      setSelectedEventData(event);
                    }}
                    className="bg-white rounded-xl border-2 border-neutral-200 p-6 text-left hover:border-primary transition-all group"
                  >
                    <h3 className="font-semibold text-neutral-900 text-lg mb-2 group-hover:text-primary transition-colors">
                      {title(event)}
                    </h3>
                    <p className="text-sm text-neutral-500 mb-3">
                      {formatEventDate(event.eventDate, locale)}
                    </p>
                    <div className="flex items-center gap-2 text-sm text-neutral-600">
                      <Users className="w-4 h-4" />
                      <span>{event.location}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Scanner view (when event is selected)
  return (
    <div className="p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          {!staff && (
            <Link href="/admin/events" className="inline-flex items-center gap-2 min-h-11 text-neutral-600 hover:text-neutral-900 transition-colors mb-4">
              <ArrowLeft className="w-4 h-4" />
              {t.back}
            </Link>
          )}
          <h1 className="text-3xl font-display font-bold text-neutral-900 mb-2">{t.title}</h1>
          <p className="text-neutral-500">{t.subtitle}</p>
          {(canFinish || canManageStaff) && (
            <div className="flex flex-wrap gap-4 mt-2 text-sm font-semibold">
              {canFinish && <Link href="/admin/door-pending" className="min-h-11 inline-flex items-center text-primary underline">{t.officerLinks.pending}</Link>}
              {canManageStaff && <Link href="/admin/door-staff" className="min-h-11 inline-flex items-center text-primary underline">{t.officerLinks.staff}</Link>}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: scan / guest list / register at the door */}
          <div className="space-y-4">
            {selectedEventData && (
              <div className="bg-primary-50 rounded-xl border border-primary-200 p-4">
                <h3 className="font-semibold text-primary-900 mb-1">{title(selectedEventData)}</h3>
                <p className="text-sm text-primary-700">
                  {formatEventDate(selectedEventData.eventDate, locale)}
                </p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {([["scan", t.scanTab], ["guests", t.guestsTab]] as const).map(([k, label]) => (
                <button key={k} onClick={() => setTab(k)}
                  className={`px-4 py-3 rounded-lg text-base font-semibold ${tab === k ? "bg-primary text-white" : "border border-neutral-300 text-neutral-700"}`}>
                  {label}
                </button>
              ))}
              {canRegister && (
                <Link href={`/admin/patients/new?event=${selectedEvent}&from=checkin`} className="px-4 py-3 rounded-lg text-base font-semibold border border-primary text-primary">
                  {doorTranslation[locale].title}
                </Link>
              )}
              <Link href={`/admin/events/${selectedEvent}/print`} className="px-4 py-3 rounded-lg text-base font-semibold border border-neutral-300 text-neutral-700">
                {t.print}
              </Link>
            </div>
            {tab === "scan" && <QrScanner eventId={selectedEvent} onScanSuccess={loadFeed} />}
            {tab === "guests" && <GuestList eventId={selectedEvent} onChange={loadFeed} initialNoPhotosOnly={noPhotosOnly} highlightRsvpId={highlightRsvpId} locale={locale} />}
          </div>

          {/* Right: checked-in list */}
          <div className="space-y-4">
            <div>
              <h2 className="font-display font-bold text-neutral-900 text-xl">{t.checkedIn(checkIns.length)}</h2>
              {totals && (
                <p className="text-sm text-neutral-500">
                  {t.totals(totals.checkedInPeople, totals.rsvpPeople, totals.rsvpParties)}
                </p>
              )}
            </div>
            <div className="bg-white rounded-xl border border-neutral-200 max-h-[600px] overflow-y-auto">
              {checkIns.length === 0 ? (
                <div className="p-8 text-center">
                  <CheckCircle className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                  <p className="text-neutral-400 text-sm">{t.none}</p>
                </div>
              ) : (
                <div className="divide-y divide-neutral-200">
                  {checkIns.map((checkIn) => (
                    <CheckInItem key={checkIn.id} checkIn={checkIn} locale={locale} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CheckInItem({ checkIn, locale }: { checkIn: any; locale: Lang }) {
  const t = checkinText[locale];
  const timeAgo = (date: Date) => {
    const seconds = Math.floor((new Date().getTime() - new Date(date).getTime()) / 1000);
    if (seconds < 60) return t.justNow;
    if (seconds < 3600) return t.ago(Math.floor(seconds / 60), "m");
    return t.ago(Math.floor(seconds / 3600), "h");
  };

  return (
    <div className="p-4 hover:bg-neutral-50 transition-colors">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
          <CheckCircle className="w-5 h-5 text-green-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-neutral-900">{checkIn.name}</p>
          <p className="text-sm text-neutral-500">
            {t.people(checkIn.headcount)} · {timeAgo(checkIn.checkInTime)}
          </p>
        </div>
      </div>
    </div>
  );
}
