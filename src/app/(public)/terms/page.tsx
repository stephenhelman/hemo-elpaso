import type { Metadata } from "next";
import { getLocaleCookie } from "@/lib/locale";
import { getPrivacyEmail } from "@/lib/email-routing";
import LegalDocument from "@/components/legal/LegalDocument";
import { terms } from "@/content/legal/terms";
import type { Lang } from "@/types";
import { defaultImage, pageMetadata } from "@/lib/seo/metadata";
import { getDefaultShareImage } from "@/sanity/data";

export const dynamic = "force-dynamic"; // language comes from a cookie

const DESCRIPTION = {
  en: "The rules for using the Hemophilia Outreach of El Paso website and its forms.",
  es: "Las reglas para usar el sitio web de Hemophilia Outreach of El Paso y sus formularios.",
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = ((await getLocaleCookie()) as Lang) === "es" ? "es" : "en";
  const { title } = terms[locale];
  return pageMetadata({ lang: locale, path: "/terms", title, description: DESCRIPTION[locale], image: defaultImage(await getDefaultShareImage(), title) });
}

export default async function Page({ searchParams }: { searchParams: { print?: string } }) {
  const locale = ((await getLocaleCookie()) as Lang) === "es" ? "es" : "en";
  return <LegalDocument doc={terms} locale={locale} path="/terms" autoPrint={searchParams.print === "1"} privacyEmail={await getPrivacyEmail()} />;
}
