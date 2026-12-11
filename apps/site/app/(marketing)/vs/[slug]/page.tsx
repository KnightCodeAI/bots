import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VsPage } from "@/components/compare/vs-page";
import { COMPARISONS } from "@/content/compare/content";
import { compareParams, findCompetitor, vsSeo } from "@/content/compare/registry";
import { pageMetadata } from "@/seo/metadata";

type Params = { params: Promise<{ slug: string }> };

export const generateStaticParams = compareParams;
export const instant = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const competitor = findCompetitor((await params).slug);
  return competitor ? pageMetadata(vsSeo(competitor)) : {};
}

export default async function ComparisonPage({ params }: Params) {
  "use cache";
  const competitor = findCompetitor((await params).slug);
  if (!competitor) notFound();
  return <VsPage competitor={competitor} content={COMPARISONS[competitor.slug].vs} />;
}
