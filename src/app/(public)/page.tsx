import type { Metadata } from "next";
import { getDefaultShareImage, getHomePage } from "@/sanity/data";
import { getLocaleCookie } from "@/lib/locale";
import { pick } from "@/sanity/helpers/pick";
import { defaultImage, pageMetadata } from "@/lib/seo/metadata";
import { homeDescription, homeTitle } from "@/lib/seo/home";
import PageSections from "@/components/sanity/PageSections";

/** Home-page title and description from Sanity when set, otherwise the ones in lib/seo/home.ts. */
export async function generateMetadata(): Promise<Metadata> {
  const page = await getHomePage();
  const lang = ((await getLocaleCookie()) as string) === "es" ? "es" : "en";
  const title = homeTitle(pick(page.seo?.title, lang), lang);
  return pageMetadata({
    lang,
    path: "/",
    title,
    absoluteTitle: true,
    description: homeDescription(pick(page.seo?.description, lang), lang),
    image: defaultImage(page.seo?.ogImage ?? (await getDefaultShareImage()), title),
  });
}

/**
 * Rendered from Sanity (homePage), with today's dictionary copy as the fallback. The events themselves come
 * from Postgres via the events context; the registration band is hidden while REGISTRATION_OPEN is false.
 * The old components in components/home/* are kept as reference.
 */
export default async function Home() {
  const data = await getHomePage();
  return <PageSections sections={data.sections} />;
}
