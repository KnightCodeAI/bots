import { compareParams, findCompetitor } from "@/content/compare/registry";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = "A list of alternatives to an AI helper, with HeyGofer";
export const size = shareImageSize;
export const contentType = "image/png";
export const generateStaticParams = compareParams;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const competitor = findCompetitor((await params).slug);
  return shareImage({ title: competitor?.alt.share ?? "AI helper alternatives, compared.", kicker: "Open source and hosted, with prices." });
}
