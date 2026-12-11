import { findJob, jobParams } from "@/content/jobs";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = "A ready-made HeyGofer assistant";
export const size = shareImageSize;
export const contentType = "image/png";
export const generateStaticParams = jobParams;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const job = findJob((await params).id);
  return shareImage({ title: job?.name ?? "A ready-made gofer", kicker: job?.description });
}
