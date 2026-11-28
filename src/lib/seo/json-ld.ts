/**
 * Structured data. PURE. Everything written into a <script> tag goes through `serializeJsonLd`: event titles and
 * descriptions are typed by the board, and a plain JSON.stringify would let "</script>" end the tag.
 */
import { ORG_NAME } from "@/lib/brand";
import { FACEBOOK_URL, FOUNDING_YEAR, ORG_ABBR, ORG_EIN, SITE_PHONE, contactEmail, siteUrl } from "@/lib/site";

const ESCAPES: Record<string, string> = {
  "<": "\\u003c", ">": "\\u003e", "&": "\\u0026", "\u2028": "\\u2028", "\u2029": "\\u2029",
};

/** Valid JSON that is also safe inside a script element: the escaped characters read back unchanged. */
export const serializeJsonLd = (data: unknown): string => JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (c) => ESCAPES[c]);

export function organizationJsonLd() {
  const site = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "NGO",
    name: ORG_NAME,
    alternateName: ORG_ABBR,
    url: site,
    // full-colour icon (SVG) and a 512px PNG; both are the brand-sheet artwork, unmodified
    logo: [`${site}/brand/hoep-icon-512.png`, `${site}/brand/hoep-icon-color.svg`],
    description: "Supporting individuals and families affected by bleeding disorders in the El Paso community since 1993.",
    foundingDate: String(FOUNDING_YEAR),
    nonprofitStatus: "https://schema.org/Nonprofit501c3",
    taxID: ORG_EIN,
    telephone: SITE_PHONE.schema,
    email: contactEmail(),
    address: { "@type": "PostalAddress", addressLocality: "El Paso", addressRegion: "TX", addressCountry: "US" },
    contactPoint: {
      "@type": "ContactPoint",
      telephone: SITE_PHONE.schema,
      contactType: "Customer Service",
      email: contactEmail(),
      availableLanguage: ["English", "Spanish"],
    },
    sameAs: [FACEBOOK_URL],
    areaServed: { "@type": "Place", name: "El Paso, Texas and surrounding areas" },
  };
}
