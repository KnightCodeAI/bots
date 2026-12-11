import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AltPage } from "@/components/compare/alt-page";
import { COMPARISONS } from "@/content/compare/content";
import { altSeo, compareParams, findCompetitor } from "@/content/compare/registry";
import { pageMetadata } from "@/seo/metadata";

type Params = { params: Promise<{ slug: string }> };

export const generateStaticParams = compareParams;
export const instant = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const competitor = findCompetitor((await params).slug);
  return competitor ? pageMetadata(altSeo(competitor)) : {};
}

export default async function AlternativesPage({ params }: Params) {
  "use cache";
  const competitor = findCompetitor((await params).slug);
  if (!competitor) notFound();
  return <AltPage competitor={competitor} content={COMPARISONS[competitor.slug].alt} />;
}
