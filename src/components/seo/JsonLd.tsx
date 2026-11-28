import { serializeJsonLd } from "@/lib/seo/json-ld";

/** The only place the site writes structured data into a page. */
export default function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
