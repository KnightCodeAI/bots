import { findTeam, teamParams } from "@/content/teams";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = "Ready-made HeyGofer helpers for a team";
export const size = shareImageSize;
export const contentType = "image/png";
export const generateStaticParams = teamParams;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const team = findTeam((await params).id);
  return shareImage({ title: team?.heading ?? "A gofer for every team.", kicker: team?.lede });
}
