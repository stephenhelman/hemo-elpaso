import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getLocaleCookie } from "@/lib/locale";
import { defaultImage, pageMetadata } from "@/lib/seo/metadata";
import { getDefaultShareImage } from "@/sanity/data";
import { withRsvpPeople } from "@/lib/rsvp/capacity";

import { getCoverUrls } from "@/lib/photos/public";
import { eventHasEnded } from "@/lib/rsvp/window";
import { publicEventSelect } from "@/lib/events/public-select";
import { EventsPageContent } from "@/components/events/EventsPageContent";

// Note: the public layout reads the locale cookie, so this route renders per request
// regardless; revalidate only takes effect if that ever changes.
export const revalidate = 60;

// Metadata lives here, not in a layout: a layout's canonical would be inherited by every event page.
export async function generateMetadata(): Promise<Metadata> {
  const lang = (await getLocaleCookie()) === "es" ? "es" : "en";

  const content = {
    en: {
      title: "Events",
      description:
        "Discover upcoming educational dinners, support groups, and community events hosted by Hemophilia Outreach of El Paso (HOEP). Join us to connect with families, learn about bleeding disorders, and build community.",
    },
    es: {
      title: "Eventos",
      description:
        "Descubra las próximas cenas educativas, grupos de apoyo y eventos comunitarios organizados por la Hemophilia Outreach of El Paso (HOEP). Únase a nosotros para conectarse con familias, aprender sobre trastornos hemorrágicos y construir comunidad.",
    },
  };

  const c = content[lang];
  return pageMetadata({ lang, path: "/events", ...c, image: defaultImage(await getDefaultShareImage(), c.title) });
}

export default async function EventsPage() {
  const allEvents = await prisma.event.findMany({
    where: {
      status: "published",
    },
    select: publicEventSelect,
    orderBy: {
      eventDate: "asc",
    },
  });

  const withPeople = await withRsvpPeople(allEvents);
  // Past events show their cover photo (chosen cover, else the first approved photo) when they have one.
  const now = new Date();
  const covers = await getCoverUrls(withPeople.filter((e) => eventHasEnded(e, now)).map((e) => e.id));
  return <EventsPageContent events={withPeople.map((e) => ({ ...e, coverPhotoUrl: covers[e.id] ?? null }))} />;
}
