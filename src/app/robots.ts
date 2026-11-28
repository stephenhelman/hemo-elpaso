import { siteUrl } from "@/lib/site";
import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        // The two API paths are what public pages need in order to render: board photos and sponsor logos, and the
        // home page's upcoming events. The longer rule wins over "/api/*".
        allow: ["/", "/api/sanity-image/", "/api/events"],
        disallow: ["/portal/*", "/admin/*", "/api/*"],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
