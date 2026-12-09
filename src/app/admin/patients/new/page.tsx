import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAdminWithPermissions } from "@/lib/permissions";
import PatientForm from "@/components/admin/patients/PatientForm";
import { addressAutocompleteEnabled } from "@/lib/address/server";
import { emptyAddress } from "@/lib/address/draft";
import { getBoardLocale } from "@/lib/board/locale";
import { adminPatientsTranslation } from "@/translation/adminPatients";
import DoorRegistration from "@/components/admin/door/DoorRegistration";
import { doorTranslation } from "@/translation/door";
import { prisma } from "@/lib/db";
import { doorIsOpen } from "@/lib/rsvp/window";
import { officerMayEnter } from "@/lib/door/rules";
import { doorAccess } from "@/lib/door/access";

export default async function NewPatientPage({ searchParams }: { searchParams: { eventId?: string; event?: string; from?: string } }) {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  const atDoor = searchParams.from === "checkin" && !!searchParams.event;
  // at the door, access is decided per event (lib/door/access.ts); the plain "Add patient" form needs canManageUsers
  if (!atDoor && !admin.can("canManageUsers")) redirect("/admin/dashboard");
  const locale = await getBoardLocale(admin);
  const t = adminPatientsTranslation[locale];

  // Opened from event check-in: registration at the door (a new family or one on file, with the RSVP).
  if (atDoor && searchParams.event) {
    const access = await doorAccess(admin, "register", searchParams.event);
    if (!access.ok) redirect(`/admin/checkin?event=${encodeURIComponent(searchParams.event)}`); // the page says why
    const staff = access.mode === "staff";
    const event = await prisma.event.findUnique({ where: { id: searchParams.event }, select: { id: true, titleEn: true, titleEs: true, status: true, eventDate: true, endDate: true } });
    const door = doorTranslation[locale];
    return (
      <div className="p-4 md:p-8 max-w-3xl">
        <Link href={`/admin/checkin?event=${encodeURIComponent(searchParams.event)}`} className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900 mb-4">
          <ArrowLeft className="w-4 h-4" /> {door.back}
        </Link>
        <h1 className="text-3xl font-display font-bold text-neutral-900 mb-1">{door.title}</h1>
        {event && <p className="text-neutral-600 mb-6">{locale === "es" ? event.titleEs : event.titleEn}</p>}
        {event && (staff ? doorIsOpen(event) : officerMayEnter(event)) ? (
          <DoorRegistration eventId={event.id} locale={locale} canViewPHI={!staff && admin.can("canViewPHI")} staff={staff} addressAutocomplete={await addressAutocompleteEnabled()} />
        ) : (
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">{door.closed}</p>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl">
      <Link href="/admin/patients" className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900 mb-6">
        <ArrowLeft className="w-4 h-4" /> {t.back}
      </Link>
      <h1 className="text-3xl font-display font-bold text-neutral-900 mb-1">{t.newTitle}</h1>
      <p className="text-neutral-600 mb-6">{t.newHint}</p>
      <PatientForm
        mode="create"
        returnEventId={searchParams.eventId}
        addressAutocomplete={await addressAutocompleteEnabled()}
        canViewPHI={admin.can("canViewPHI")}
        locale={locale}
        initial={{ firstName: "", lastName: "", email: "", phone: "", address: emptyAddress(), language: "en", familySize: 1, diagnoses: [], members: [], consentData: false, consentMedia: false, attestation: false }}
      />
    </div>
  );
}
