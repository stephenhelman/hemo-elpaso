import { SITE_TIMEZONE } from "@/lib/site";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { recapMetadata } from "@/lib/seo/metadata";
import { publicEventSelect } from "@/lib/events/public-select";
import { getDefaultShareImage } from "@/sanity/data";
import { prisma } from "@/lib/db";
import { getLocaleCookie } from "@/lib/locale";
import type { Lang } from "@/types";
import Link from "next/link";
import { ArrowLeft, Calendar, MapPin } from "lucide-react";
import { getApprovedPhotos } from "@/lib/photos/public";
import PhotoGallery from "@/components/gallery/PhotoGallery";

interface Props {
  params: { slug: string };
}

// Rendered per request: the page reads the visitor's locale cookie and live RSVP counts, and events
// are created after deploy. (generateStaticParams made new slugs fail with DYNAMIC_SERVER_USAGE.)
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await prisma.event.findUnique({ where: { slug: params.slug }, select: publicEventSelect });
  // The same condition as the page below, which answers 404 otherwise.
  if (!event || event.status === "draft") return {};
  if (!event.recapPublishedAt && (await getApprovedPhotos(event.id)).length === 0) return {};
  const lang = (await getLocaleCookie()) === "es" ? "es" : "en";
  return recapMetadata(event, lang, await getDefaultShareImage());
}

export default async function EventRecapPublicPage({ params }: Props) {
  const locale = (await getLocaleCookie()) as Lang;

  const event = await prisma.event.findUnique({
    where: { slug: params.slug },
    select: {
      // explicit public fields only
      slug: true,
      titleEn: true,
      titleEs: true,
      eventDate: true,
      location: true,
      recapTitleEn: true,
      recapTitleEs: true,
      recapBodyEn: true,
      recapBodyEs: true,
      id: true,
      status: true,
      recapPublishedAt: true,
    },
  });

  // The page exists when the recap text is published OR the event has approved photos (the gallery links here).
  // recapGalleryEmbedUrl is dormant: the gallery below replaces the external embed.
  if (!event || event.status === "draft") notFound();
  const photos = await getApprovedPhotos(event.id);
  const hasRecap = !!event.recapPublishedAt;
  if (!hasRecap && photos.length === 0) notFound();

  const title = !hasRecap ? null : locale === "es" ? (event.recapTitleEs ?? event.recapTitleEn) : event.recapTitleEn;
  const body = !hasRecap ? null : locale === "es" ? (event.recapBodyEs ?? event.recapBodyEn) : event.recapBodyEn;
  const eventTitle = locale === "es" ? event.titleEs : event.titleEn;

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="max-w-4xl mx-auto px-4 py-12">
        {/* Back */}
        <Link
          href={`/events/${event.slug}`}
          className="inline-flex items-center gap-2 text-neutral-500 hover:text-neutral-900 transition-colors mb-8 text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          {locale === "es" ? "Volver al evento" : "Back to event"}
        </Link>

        {/* Header */}
        <div className="mb-8">
          <p className="text-primary font-semibold text-sm uppercase tracking-wide mb-2">
            {hasRecap ? (locale === "es" ? "Resumen del Evento" : "Event Recap") : locale === "es" ? "Fotos del Evento" : "Event Photos"}
          </p>
          <h1 className="text-4xl font-display font-bold text-neutral-900 mb-4 leading-tight">
            {title ?? eventTitle}
          </h1>
          <div className="flex flex-wrap gap-4 text-sm text-neutral-500">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              {new Date(event.eventDate).toLocaleDateString(
                locale === "es" ? "es-MX" : "en-US",
                { timeZone: SITE_TIMEZONE, weekday: "long", month: "long", day: "numeric", year: "numeric" },
              )}
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4" />
              {event.location}
            </span>
          </div>
        </div>

        {/* Body */}
        {body && (
          <div className="bg-white rounded-2xl border border-neutral-200 p-8 mb-8">
            <div className="prose prose-neutral max-w-none">
              {body.split("\n").map((para, i) =>
                para.trim() ? (
                  <p key={i} className="text-neutral-700 leading-relaxed mb-4 last:mb-0">
                    {para}
                  </p>
                ) : (
                  <br key={i} />
                ),
              )}
            </div>
          </div>
        )}

        {/* Photo gallery: approved photos only, in the order set in the admin */}
        {photos.length > 0 && (
          <div className="mb-8">
            <h2 className="font-display font-bold text-neutral-900 text-xl mb-4">
              {locale === "es" ? "Galería de Fotos" : "Photo Gallery"}
            </h2>
            <PhotoGallery photos={photos} locale={locale} />
          </div>
        )}

        {/* Footer nav */}
        <div className="flex items-center justify-between pt-4 border-t border-neutral-200">
          <Link
            href={`/events/${event.slug}`}
            className="text-sm text-primary hover:underline"
          >
            {locale === "es" ? "← Volver al evento" : "← Back to event"}
          </Link>
          <Link href="/events" className="text-sm text-neutral-500 hover:text-neutral-700 hover:underline">
            {locale === "es" ? "Ver todos los eventos" : "All events"}
          </Link>
        </div>
      </div>
    </div>
  );
}
