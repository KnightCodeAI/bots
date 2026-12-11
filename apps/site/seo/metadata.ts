import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import type { PageSeo } from "@/seo/pages";

export const fullTitle = (page: PageSeo) => (page.title.includes(SITE.name) ? page.title : `${page.title} · ${SITE.name}`);

export function pageMetadata(page: PageSeo): Metadata {
  const title = fullTitle(page);
  const share = page.share ?? { title, description: page.description };
  return {
    title: { absolute: title },
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: { type: "website", siteName: SITE.name, locale: "en_US", url: page.path, ...share },
    twitter: { card: "summary_large_image" },
    ...(page.indexed === false && { robots: { index: false, follow: false } }),
  };
}
