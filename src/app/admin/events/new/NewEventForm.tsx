"use client";

import { siteHost } from "@/lib/site";
import { fromSiteDatetimeLocal } from "@/lib/datetime";
import { flyerFileError } from "@/lib/flyers";
import { saveFlyers } from "@/lib/flyers/upload-client";
import AgeGroupPicker from "@/components/admin/events/AgeGroupPicker";
import { useState, useRef, useEffect } from "react";
import { useBoardLocale } from "@/components/admin/BoardLocaleProvider";
import { adminEventEditTranslation } from "@/translation/adminPages";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Upload, FileText, X } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import BilingualInput from "@/components/form/BilingualInput";
import PlacesAutocompleteInput from "@/components/form/PlacesAutocompleteInput";
import SponsorPicker, { type SponsorOption } from "@/components/admin/SponsorPicker";
import VirtualSettings from "@/components/admin/VirtualSettings";
import { EVENT_SLUG_ERROR, EVENT_SLUG_HINT, EVENT_SLUG_MAX, slugFromTitle } from "@/lib/events/slug";

const categoryOptions = [
  { value: "EDUCATION", label: "Educational Seminar" },
  { value: "SOCIAL", label: "Social Event" },
  { value: "FUNDRAISING", label: "Fundraising" },
  { value: "ADVOCACY", label: "Advocacy" },
  { value: "YOUTH", label: "Youth Program" },
  { value: "FAMILY_SUPPORT", label: "Family Support" },
  { value: "MEDICAL_UPDATE", label: "Medical Update" },
  { value: "FINANCIAL_ASSISTANCE", label: "Financial Assistance" },
];

export default function NewEventPage({ sponsorOptions = [], recordingsOn = false }: { sponsorOptions?: SponsorOption[]; recordingsOn?: boolean }) {
  const router = useRouter();
  const locale = useBoardLocale();
  const [loading, setLoading] = useState(false);
  const [flyerEn, setFlyerEn] = useState<File | null>(null);
  const [flyerEs, setFlyerEs] = useState<File | null>(null);
  const [altEn, setAltEn] = useState("");
  const [altEs, setAltEs] = useState("");
  const flyerEnRef = useRef<HTMLInputElement>(null);
  const flyerEsRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    // Basic Info
    titleEn: "",
    titleEs: "",
    descriptionEn: "",
    descriptionEs: "",
    slug: "",

    // Date & Location
    eventDate: "",
    eventTime: "",
    endDate: "",
    location: "",
    maxCapacity: "",
    rsvpDeadline: "",

    // Categorization
    category: "FAMILY_SUPPORT",
    targetAudience: "all",
    language: "both",
    isPriority: false,
    allowUninvitedRequests: true,
    virtualEnabled: false,
    meetUrl: "",
    youtubeUrl: "",
    isRecorded: false,
    status: "draft",

    // Targeting
    targetConditions: [] as string[],
    targetSeverity: [] as string[],
    targetAgeGroups: [] as string[],

    // Sponsors (Sanity ids)
    sponsorSanityIds: [] as string[],
  });

  const updateFormData = (data: Partial<typeof formData>) => {
    setFormData((prev) => ({ ...prev, ...data }));
  };

  /** Refuse a file that cannot be a flyer when it is picked, before the event is created. */
  const pickFlyerFile = (input: HTMLInputElement, set: (f: File | null) => void) => {
    const file = input.files?.[0] ?? null;
    const problem = file && flyerFileError(file);
    if (problem) {
      toast.error(problem);
      input.value = "";
      set(null);
      return;
    }
    set(file);
  };

  const toggleArrayValue = (
    field: "targetConditions" | "targetSeverity" | "targetAgeGroups",
    value: string,
  ) => {
    const current = formData[field];
    if (current.includes(value)) {
      updateFormData({ [field]: current.filter((v) => v !== value) });
    } else {
      updateFormData({ [field]: [...current, value] });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Combine date and time
      // all admin-entered times are Mountain Time, whatever zone this browser is in
      const eventDateTime = fromSiteDatetimeLocal(`${formData.eventDate}T${formData.eventTime}`);
      const rsvpDeadlineDate = formData.rsvpDeadline ? fromSiteDatetimeLocal(formData.rsvpDeadline) : null;
      if (!eventDateTime) {
        toast.error("Pick an event date and time");
        setLoading(false);
        return;
      }

      const response = await fetch("/api/admin/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          eventDate: eventDateTime.toISOString(),
          // optional end (Mountain Time -> UTC ISO); without it the event is treated as ending 12h after it starts
          endDate: formData.endDate ? (fromSiteDatetimeLocal(formData.endDate)?.toISOString() ?? null) : null,
          rsvpDeadline: rsvpDeadlineDate?.toISOString(),
          maxCapacity: formData.maxCapacity
            ? parseInt(formData.maxCapacity)
            : null,
        }),
      });

      if (response.ok) {
        const event = await response.json();

        // Upload flyers if selected
        if (flyerEn || flyerEs || altEn.trim() || altEs.trim()) {
          try {
            await saveFlyers(event.id, { files: { en: flyerEn, es: flyerEs }, alt: { en: altEn, es: altEs } });
          } catch (err) {
            const reason = err instanceof Error ? err.message : "unknown error";
            toast.error(`Event created, but the flyer was not saved. ${reason} Add it from this edit page.`, { duration: 15000 });
            router.push(`/admin/events/${event.id}/edit`);
            return;
          }
        }

        router.push("/admin/events");
      } else {
        const data = await response.json();
        toast.error(data.error || "Failed to create event");
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to create event",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <Link
        href="/admin/events"
        className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900 transition-colors mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Events
      </Link>

      <h1 className="text-3xl font-display font-bold text-neutral-900 mb-8">
        Create New Event
      </h1>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Basic Information */}
        <Section title="Basic Information">
          <BilingualInput
            label="Event Title"
            name="title"
            value={{ en: formData.titleEn, es: formData.titleEs }}
            onChange={(v) =>
              updateFormData({
                titleEn: v.en,
                titleEs: v.es,
                slug: slugFromTitle(v.en),
              })
            }
            required
          />

          <FormField label="URL Slug" required>
            <input
              type="text"
              required
              value={formData.slug}
              onChange={(e) => updateFormData({ slug: e.target.value })}
              className={inputClass}
              placeholder="spring-educational-dinner-2026"
              maxLength={EVENT_SLUG_MAX}
              pattern="[a-z0-9\-]+"
              title={EVENT_SLUG_ERROR}
              aria-describedby="event-slug-hint"
            />
            <p id="event-slug-hint" className="text-xs text-neutral-600 mt-1 font-medium">
              {EVENT_SLUG_HINT}
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              URL: {siteHost()}/events/{formData.slug || "your-event-slug"}
            </p>
          </FormField>

          <BilingualInput
            label="Description"
            name="description"
            hint={adminEventEditTranslation[locale].descriptionLinkHint}
            value={{ en: formData.descriptionEn, es: formData.descriptionEs }}
            onChange={(v) =>
              updateFormData({ descriptionEn: v.en, descriptionEs: v.es })
            }
            type="textarea"
            rows={4}
            required
          />
        </Section>

        {/* Date & Location */}
        <Section title="Date & Location">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Event Date" required>
              <input
                type="date"
                required
                value={formData.eventDate}
                onChange={(e) => updateFormData({ eventDate: e.target.value })}
                className={inputClass}
              />
            </FormField>

            <FormField label="Event Time" required>
              <input
                type="time"
                required
                value={formData.eventTime}
                onChange={(e) => updateFormData({ eventTime: e.target.value })}
                className={inputClass}
              />
            </FormField>
          </div>

          <FormField label="Ends (optional)">
            <input
              type="datetime-local"
              value={formData.endDate}
              min={formData.eventDate && formData.eventTime ? `${formData.eventDate}T${formData.eventTime}` : undefined}
              onChange={(e) => updateFormData({ endDate: e.target.value })}
              className={inputClass}
            />
            <p className="text-xs text-neutral-500 mt-1">
              RSVPs and the check-in QR stop working after this. Leave blank for start + 12 hours.
            </p>
          </FormField>

          <FormField label="Location" required>
            <PlacesAutocompleteInput
              value={formData.location}
              onChange={(v) => updateFormData({ location: v })}
              required
              placeholder="UMC El Paso Conference Center, 4815 Alameda Ave"
              className={inputClass}
            />
          </FormField>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Max Capacity">
              <input
                type="number"
                min="1"
                value={formData.maxCapacity}
                onChange={(e) =>
                  updateFormData({ maxCapacity: e.target.value })
                }
                className={inputClass}
                placeholder="Leave blank for unlimited"
              />
            </FormField>

            <FormField label="RSVP Deadline">
              <input
                type="date"
                value={formData.rsvpDeadline}
                onChange={(e) =>
                  updateFormData({ rsvpDeadline: e.target.value })
                }
                className={inputClass}
              />
            </FormField>
          </div>
        </Section>

        {/* Categorization */}
        <Section title="Categorization">
          <FormField label="Category" required>
            <select
              required
              value={formData.category}
              onChange={(e) => updateFormData({ category: e.target.value })}
              className={inputClass}
            >
              {categoryOptions.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </FormField>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FormField label="Target Audience" required>
              <select
                required
                value={formData.targetAudience}
                onChange={(e) =>
                  updateFormData({ targetAudience: e.target.value })
                }
                className={inputClass}
              >
                <option value="all">All Ages</option>
                <option value="youth">Youth</option>
                <option value="adults">Adults</option>
                <option value="families">Families</option>
              </select>
            </FormField>

            <FormField label="Language" required>
              <select
                required
                value={formData.language}
                onChange={(e) => updateFormData({ language: e.target.value })}
                className={inputClass}
              >
                <option value="both">Both (EN/ES)</option>
                <option value="en">English Only</option>
                <option value="es">Spanish Only</option>
              </select>
            </FormField>

            <FormField label="Status" required>
              <select
                required
                value={formData.status}
                onChange={(e) => updateFormData({ status: e.target.value })}
                className={inputClass}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="cancelled">Cancelled</option>
                <option value="completed">Completed</option>
              </select>
            </FormField>
          </div>

          <FormField label="Priority Event">
            <label className="flex items-center gap-3 p-3 rounded-lg border border-neutral-200 hover:border-primary-200 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={formData.isPriority}
                onChange={(e) =>
                  updateFormData({ isPriority: e.target.checked })
                }
                className="w-4 h-4 rounded border-neutral-300 text-primary focus:ring-primary"
              />
              <span className="text-sm text-neutral-700">
                Mark as featured/priority event (will appear first in
                recommendations)
              </span>
            </label>
          </FormField>

          <FormField label="Recorded or streamed">
            <label className="flex items-center gap-3 p-3 rounded-lg border border-neutral-200 hover:border-primary-200 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={formData.isRecorded}
                onChange={(e) => updateFormData({ isRecorded: e.target.checked })}
                className="w-4 h-4 rounded border-neutral-300 text-primary focus:ring-primary"
              />
              <span className="text-sm text-neutral-700">
                This event is recorded or streamed. The recording notice shows on the RSVP page once recordings are available.
              </span>
            </label>
          </FormField>

          <FormField label="Requests and virtual attendance">
            <VirtualSettings recordingsOn={recordingsOn} value={{ allowUninvitedRequests: formData.allowUninvitedRequests, virtualEnabled: formData.virtualEnabled, meetUrl: formData.meetUrl, youtubeUrl: formData.youtubeUrl }}
              onChange={(v) => updateFormData(v)} />
          </FormField>
        </Section>

        {/* Sponsors */}
        <Section title="Sponsors (Optional)">
          <p className="text-sm text-neutral-600 -mt-2">Shown as &ldquo;Sponsored by&rdquo; on the public event page. Manage sponsors in the Studio.</p>
          <SponsorPicker options={sponsorOptions} value={formData.sponsorSanityIds} onChange={(ids) => updateFormData({ sponsorSanityIds: ids })} />
        </Section>

        {/* Targeting */}
        <Section title="Targeting (Optional)">
          <FormField label="Target Conditions">
            <div className="grid grid-cols-2 gap-2">
              {[
                "hemophilia_a",
                "hemophilia_b",
                "von_willebrand",
                "other",
                "carrier",
                "family_caregiver",
              ].map(
                (cond) => (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => toggleArrayValue("targetConditions", cond)}
                    className={`p-3 rounded-lg border-2 transition-all text-sm font-medium ${
                      formData.targetConditions.includes(cond)
                        ? "border-primary bg-primary-50 text-primary"
                        : "border-neutral-200 hover:border-primary-200"
                    }`}
                  >
                    {cond
                      .replace(/_/g, " ")
                      .replace(/\b\w/g, (l) => l.toUpperCase())}
                  </button>
                ),
              )}
            </div>
          </FormField>

          <FormField label="Target Severity">
            <div className="grid grid-cols-3 gap-2">
              {["mild", "moderate", "severe"].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => toggleArrayValue("targetSeverity", sev)}
                  className={`p-3 rounded-lg border-2 transition-all text-sm font-medium ${
                    formData.targetSeverity.includes(sev)
                      ? "border-primary bg-primary-50 text-primary"
                      : "border-neutral-200 hover:border-primary-200"
                  }`}
                >
                  {sev.charAt(0).toUpperCase() + sev.slice(1)}
                </button>
              ))}
            </div>
          </FormField>

          <FormField label="Target Age Groups">
            <p className="text-xs text-neutral-500 mb-2">
              Leave empty for any age. A household matches if any eligible person (primary, minors, confirmed adults) is in a selected group.
            </p>
            <AgeGroupPicker
              value={formData.targetAgeGroups}
              onChange={(v) => setFormData((f) => ({ ...f, targetAgeGroups: v }))}
            />
          </FormField>
        </Section>

        {/* Flyers */}
        <Section title="Event Flyers (Optional)">
          <p className="text-sm text-neutral-500 -mt-2">
            You can also upload flyers after creation from the event edit page.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* English Flyer */}
            <FormField label="English Flyer (PDF, JPG, PNG, max 10 MB)">
              <div className="relative">
                <input
                  ref={flyerEnRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="hidden"
                  id="newFlyerEn"
                  onChange={(e) => pickFlyerFile(e.target, setFlyerEn)}
                />
                <label
                  htmlFor="newFlyerEn"
                  className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-neutral-300 rounded-lg cursor-pointer hover:border-primary hover:bg-primary-50 transition-colors"
                >
                  {flyerEn ? (
                    <FileText className="w-5 h-5 text-primary" />
                  ) : (
                    <Upload className="w-5 h-5" />
                  )}
                  <span className="text-sm truncate max-w-[180px]">
                    {flyerEn ? flyerEn.name : "Select English Flyer"}
                  </span>
                </label>
                {flyerEn && (
                  <button
                    type="button"
                    onClick={() => { setFlyerEn(null); if (flyerEnRef.current) flyerEnRef.current.value = ""; }}
                    className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <FlyerLocalPreview file={flyerEn} alt={altEn} />
              <input type="text" value={altEn} maxLength={300} onChange={(e) => setAltEn(e.target.value)} placeholder="Short description (English): read by screen readers, shown if images are blocked" aria-label="English flyer short description" className="mt-2 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            </FormField>

            {/* Spanish Flyer */}
            <FormField label="Spanish Flyer (PDF, JPG, PNG, max 10 MB)">
              <div className="relative">
                <input
                  ref={flyerEsRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="hidden"
                  id="newFlyerEs"
                  onChange={(e) => pickFlyerFile(e.target, setFlyerEs)}
                />
                <label
                  htmlFor="newFlyerEs"
                  className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-neutral-300 rounded-lg cursor-pointer hover:border-primary hover:bg-primary-50 transition-colors"
                >
                  {flyerEs ? (
                    <FileText className="w-5 h-5 text-primary" />
                  ) : (
                    <Upload className="w-5 h-5" />
                  )}
                  <span className="text-sm truncate max-w-[180px]">
                    {flyerEs ? flyerEs.name : "Select Spanish Flyer"}
                  </span>
                </label>
                {flyerEs && (
                  <button
                    type="button"
                    onClick={() => { setFlyerEs(null); if (flyerEsRef.current) flyerEsRef.current.value = ""; }}
                    className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <FlyerLocalPreview file={flyerEs} alt={altEs} />
              <input type="text" value={altEs} maxLength={300} onChange={(e) => setAltEs(e.target.value)} placeholder="Descripción corta (español): la leen los lectores de pantalla, se muestra si se bloquean las imágenes" aria-label="Spanish flyer short description" className="mt-2 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            </FormField>
          </div>
        </Section>

        {/* Submit */}
        <div className="flex gap-4 pt-4">
          <button
            type="submit"
            disabled={loading}
            className="px-8 py-3 rounded-full bg-primary text-white font-semibold hover:bg-primary-600 transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {flyerEn || flyerEs ? "Creating & Uploading..." : "Creating..."}
              </>
            ) : (
              "Create Event"
            )}
          </button>
          <Link
            href="/admin/events"
            className="px-8 py-3 rounded-full border-2 border-neutral-300 text-neutral-700 font-semibold hover:border-neutral-400 transition-colors"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-neutral-200 p-6">
      <h2 className="font-display font-bold text-neutral-900 text-xl mb-6">
        {title}
      </h2>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-semibold text-neutral-700">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputClass = `
  w-full px-4 py-2.5 rounded-xl border border-neutral-200
  text-neutral-900 text-sm placeholder:text-neutral-400
  focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary
  transition-colors bg-white
`.trim();


/** Image preview of a just-selected flyer (a PDF shows nothing here: its name is already on the picker). */
function FlyerLocalPreview({ file, alt }: { file: File | null; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) { setUrl(null); return; }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt || "Flyer preview"} className="mt-2 max-h-48 w-auto rounded border border-neutral-200" />;
}
