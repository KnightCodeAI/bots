import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { indexedPages } from "@/seo/pages";

export default function sitemap(): MetadataRoute.Sitemap {
  return indexedPages().map((page) => ({
    url: `${SITE.url}${page.path === "/" ? "" : page.path}`,
    ...(page.modified && { lastModified: page.modified }),
    changeFrequency: page.path === "/" ? "weekly" : "monthly",
    priority: page.path === "/" ? 1 : 0.7,
  }));
}
