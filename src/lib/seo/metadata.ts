/**
 * Page metadata for indexable public pages. PURE. Every such page names ITSELF as canonical and og:url (relative paths
 * resolve against `metadataBase` in the public layout); the layout deliberately sets neither, so nothing is inherited
 * from another page. Next replaces `openGraph` and `twitter` whole, which is why every field is set here.
 */
import type { Metadata } from "next";
import { ORG_NAME } from "@/lib/brand";
import { formatEventDate } from "@/lib/datetime";
import { pickFlyer, type EventFlyers } from "@/lib/flyers";
import { stripLinks } from "@/lib/events/links";

type Lang = "en" | "es";

export type ShareImage = { url: string; alt?: string; width?: number; height?: number };

/** The site-wide default share image is 1200x630. */
export const defaultImage = (url: string, alt: string): ShareImage => ({ url, alt, width: 1200, height: 630 });

export function pageMetadata(m: {
  lang: Lang;
  path: string;
  title: string;
  description: string;
  image: ShareImage;
  /** Use the title as written, without the " | Organization" suffix. */
  absoluteTitle?: boolean;
}): Metadata {
  return {
    title: m.absoluteTitle ? { absolute: m.title } : m.title,
    description: m.description,
    alternates: { canonical: m.path },
    openGraph: {
      type: "website",
      locale: m.lang === "es" ? "es_MX" : "en_US",
      siteName: ORG_NAME,
      url: m.path,
      title: m.title,
      description: m.description,
      images: [m.image],
    },
    twitter: { card: "summary_large_image", title: m.title, description: m.description, images: [m.image.url] },
  };
}

/** One line of plain text, cut at a word boundary. */
export function excerpt(text: string | null | undefined, max = 160): string {
  const s = (text ?? "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s.,;:·-]+$/, "")}…`;
}

export type EventMeta = EventFlyers & {
  slug: string;
  titleEn: string;
  titleEs: string;
  descriptionEn: string | null;
  descriptionEs: string | null;
  eventDate: Date;
  location: string;
  recapTitleEn: string | null;
  recapTitleEs: string | null;
  recapBodyEn: string | null;
  recapBodyEs: string | null;
  recapPublishedAt: Date | null;
};

/** The flyer in the visitor's language (else the other one) when it is an image, otherwise the default share image. */
function eventImage(e: EventMeta, lang: Lang, title: string, fallback: string): ShareImage {
  const flyer = pickFlyer(e, lang);
  return flyer && !flyer.isPdf ? { url: flyer.url, alt: flyer.alt || title } : defaultImage(fallback, title);
}

const titleOf = (e: EventMeta, lang: Lang) => (lang === "es" ? e.titleEs || e.titleEn : e.titleEn);

export function eventMetadata(e: EventMeta, lang: Lang, fallbackImage: string): Metadata {
  const title = titleOf(e, lang);
  const about = lang === "es" ? e.descriptionEs || e.descriptionEn : e.descriptionEn;
  return pageMetadata({
    lang,
    path: `/events/${e.slug}`,
    title,
    description: excerpt([`${formatEventDate(e.eventDate, lang)} · ${e.location}.`, stripLinks(about ?? "")].filter(Boolean).join(" ")),
    image: eventImage(e, lang, title, fallbackImage),
  });
}

/** The recap page exists with published recap text, approved photos, or both (the caller checks that it exists). */
export function recapMetadata(e: EventMeta, lang: Lang, fallbackImage: string): Metadata {
  const published = !!e.recapPublishedAt;
  const eventTitle = titleOf(e, lang);
  const recapTitle = published ? (lang === "es" ? e.recapTitleEs || e.recapTitleEn : e.recapTitleEn) : null;
  const body = published ? (lang === "es" ? e.recapBodyEs || e.recapBodyEn : e.recapBodyEn) : null;
  const kind = published ? (lang === "es" ? "Resumen" : "Recap") : lang === "es" ? "Fotos" : "Photos";
  const title = `${kind}: ${recapTitle || eventTitle}`;
  const date = formatEventDate(e.eventDate, lang);
  const fallbackText = lang === "es"
    ? `${published ? "Resumen y fotos" : "Fotos"} de ${eventTitle}, ${date}, con ${ORG_NAME}.`
    : `${published ? "Recap and photos" : "Photos"} from ${eventTitle}, ${date}, with ${ORG_NAME}.`;
  return pageMetadata({
    lang,
    path: `/events/${e.slug}/recap`,
    title,
    description: excerpt(body) || excerpt(fallbackText),
    image: eventImage(e, lang, title, fallbackImage),
  });
}
