import { compareParams, findCompetitor } from "@/content/compare/registry";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = "A comparison of HeyGofer with another AI helper";
export const size = shareImageSize;
export const contentType = "image/png";
export const generateStaticParams = compareParams;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const competitor = findCompetitor((await params).slug);
  return shareImage({ title: competitor?.vs.share ?? "HeyGofer, compared.", kicker: "From public sources, with every claim linked." });
}
