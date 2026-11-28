import { organizationJsonLd } from "@/lib/seo/json-ld";
import JsonLd from "./JsonLd";

export default function OrganizationSchema() {
  return <JsonLd data={organizationJsonLd()} />;
}
