import type { Metadata } from "next";
import { getLocaleCookie } from "@/lib/locale";
import { getPrivacyEmail } from "@/lib/email-routing";
import LegalDocument from "@/components/legal/LegalDocument";
import { children } from "@/content/legal/children";
import type { Lang } from "@/types";
import { defaultImage, pageMetadata } from "@/lib/seo/metadata";
import { getDefaultShareImage } from "@/sanity/data";

export const dynamic = "force-dynamic"; // language comes from a cookie

const DESCRIPTION = {
  en: "How Hemophilia Outreach of El Paso handles information about children, and the age rules for this site.",
  es: "Cómo Hemophilia Outreach of El Paso maneja la información de los niños y las reglas de edad de este sitio.",
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = ((await getLocaleCookie()) as Lang) === "es" ? "es" : "en";
  const { title } = children[locale];
  return pageMetadata({ lang: locale, path: "/children", title, description: DESCRIPTION[locale], image: defaultImage(await getDefaultShareImage(), title) });
}

export default async function Page({ searchParams }: { searchParams: { print?: string } }) {
  const locale = ((await getLocaleCookie()) as Lang) === "es" ? "es" : "en";
  return <LegalDocument doc={children} locale={locale} path="/children" autoPrint={searchParams.print === "1"} privacyEmail={await getPrivacyEmail()} />;
}
