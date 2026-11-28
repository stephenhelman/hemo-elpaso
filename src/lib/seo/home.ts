/** The home page's search title and description. PURE. */
import { ORG_NAME } from "@/lib/brand";

type Lang = "en" | "es";

export const HOME_TITLE: Record<Lang, string> = {
  en: "Hemophilia & Bleeding Disorder Support in El Paso | HOEP",
  es: "Apoyo para hemofilia y trastornos hemorrágicos en El Paso | HOEP",
};

const HOME_DESCRIPTION: Record<Lang, string> = {
  en: "Supporting individuals and families affected by bleeding disorders in the El Paso community since 1993. Educational events, financial assistance, and community support for hemophilia and bleeding disorders.",
  es: "Apoyando a individuos y familias afectadas por trastornos hemorrágicos en la comunidad de El Paso desde 1993. Eventos educativos, asistencia financiera y apoyo comunitario para hemofilia y trastornos hemorrágicos.",
};

/**
 * A title written in the Studio wins. The organization name alone is what the first content load put there, and it is
 * treated as "not written": it says nothing a searcher looks for.
 */
export const homeTitle = (fromSanity: string | undefined, lang: Lang): string =>
  fromSanity && fromSanity.trim() !== ORG_NAME ? fromSanity : HOME_TITLE[lang];

export const homeDescription = (fromSanity: string | undefined, lang: Lang): string => fromSanity || HOME_DESCRIPTION[lang];
