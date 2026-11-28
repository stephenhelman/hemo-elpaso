import type { Metadata } from "next";
import { getLocaleCookie } from "@/lib/locale";
import { getPrivacyEmail } from "@/lib/email-routing";
import LegalDocument from "@/components/legal/LegalDocument";
import { privacy } from "@/content/legal/privacy";
import type { Lang } from "@/types";
import { defaultImage, pageMetadata } from "@/lib/seo/metadata";
import { getDefaultShareImage } from "@/sanity/data";

export const dynamic = "force-dynamic"; // language comes from a cookie

const DESCRIPTION = {
  en: "How Hemophilia Outreach of El Paso collects, uses, protects and deletes your information, and the choices you have.",
  es: "Cómo Hemophilia Outreach of El Paso recopila, usa, protege y borra su información, y las opciones que usted tiene.",
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = ((await getLocaleCookie()) as Lang) === "es" ? "es" : "en";
  const { title } = privacy[locale];
  return pageMetadata({ lang: locale, path: "/privacy", title, description: DESCRIPTION[locale], image: defaultImage(await getDefaultShareImage(), title) });
}

export default async function Page({ searchParams }: { searchParams: { print?: string } }) {
  const locale = ((await getLocaleCookie()) as Lang) === "es" ? "es" : "en";
  return <LegalDocument doc={privacy} locale={locale} path="/privacy" autoPrint={searchParams.print === "1"} privacyEmail={await getPrivacyEmail()} />;
}
