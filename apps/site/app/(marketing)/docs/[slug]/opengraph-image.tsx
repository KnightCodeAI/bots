import { docParams, findDoc } from "@/content/docs";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = "A page of the HeyGofer docs";
export const size = shareImageSize;
export const contentType = "image/png";
export const generateStaticParams = docParams;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const doc = findDoc((await params).slug);
  return shareImage({ title: doc ? `${doc.title}.` : "HeyGofer docs.", kicker: doc?.description });
}
