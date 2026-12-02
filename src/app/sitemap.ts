import { siteUrl } from "@/lib/site";
import { registrationOpen } from "@/lib/registration";
import { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { LEGAL_EFFECTIVE_DATES } from "@/content/legal/meta";

// Built for each request: events and recaps are published without a deploy.
export const dynamic = "force-dynamic";

const latest = (dates: (Date | null | undefined)[]): Date | undefined => {
  const times = dates.flatMap((d) => (d ? [d.getTime()] : []));
  return times.length ? new Date(Math.max(...times)) : undefined;
};

const legalDay = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** `lastModified` is only given where a real date is known; search engines ignore dates that aren't. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteUrl();

  const events = await prisma.event.findMany({
    where: { status: { in: ["published", "completed"] } },
    // public fields only; photos give a date and nothing else
    select: { slug: true, updatedAt: true, recapPublishedAt: true, photos: { where: { approved: true }, select: { uploadedAt: true } } },
    orderBy: { eventDate: "desc" },
  });

  const entry = (path: string, lastModified?: Date) => ({ url: `${baseUrl}${path}`, ...(lastModified ? { lastModified } : {}) });

  const staticPages = [
    entry(""),
    entry("/about"),
    entry("/events", latest(events.map((e) => e.updatedAt))),
    entry("/gallery", latest(events.flatMap((e) => e.photos.map((p) => p.uploadedAt)))),
    entry("/resources"),
    entry("/scholarships"),
    entry("/get-involved"),
    entry("/contact"),
    // each page has its own date; the index changes when any of them does
    entry("/legal", latest(Object.values(LEGAL_EFFECTIVE_DATES).map(legalDay))),
    entry("/privacy", legalDay(LEGAL_EFFECTIVE_DATES.privacy)),
    entry("/terms", legalDay(LEGAL_EFFECTIVE_DATES.terms)),
    entry("/children", legalDay(LEGAL_EFFECTIVE_DATES.children)),
    // Public sign-up page only while REGISTRATION_OPEN=true
    ...(registrationOpen() ? [entry("/register-info")] : []),
  ];

  const eventPages = events.map((e) => entry(`/events/${e.slug}`, e.updatedAt));

  // A recap page exists with published recap text, approved photos, or both.
  const recapPages = events
    .filter((e) => e.recapPublishedAt || e.photos.length > 0)
    .map((e) => entry(`/events/${e.slug}/recap`, latest([e.updatedAt, ...e.photos.map((p) => p.uploadedAt)])));

  return [...staticPages, ...eventPages, ...recapPages];
}
