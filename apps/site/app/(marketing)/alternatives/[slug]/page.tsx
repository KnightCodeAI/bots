import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AltPage } from "@/components/compare/alt-page";
import { ALT_CONTENT } from "@/content/compare/content";
import { altParams, altSeo, findAlt } from "@/content/compare/registry";
import { pageMetadata } from "@/seo/metadata";

type Params = { params: Promise<{ slug: string }> };

export const generateStaticParams = altParams;
export const instant = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const competitor = findAlt((await params).slug);
  return competitor ? pageMetadata(altSeo(competitor)) : {};
}

export default async function AlternativesPage({ params }: Params) {
  "use cache";
  const competitor = findAlt((await params).slug);
  if (!competitor) notFound();
  return <AltPage competitor={competitor} content={ALT_CONTENT[competitor.slug]} />;
}
