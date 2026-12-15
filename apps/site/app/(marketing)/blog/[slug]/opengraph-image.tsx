import { findPost, postParams } from "@/content/blog";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = "A post on the HeyGofer blog";
export const size = shareImageSize;
export const contentType = "image/png";
export const generateStaticParams = postParams;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const post = findPost((await params).slug);
  return shareImage({ title: post ? `${post.title}.` : "The HeyGofer blog.", kicker: post?.description });
}
