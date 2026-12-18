import { assistantParams, findAssistant } from "@/content/assistants";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = "What a HeyGofer assistant can do for you";
export const size = shareImageSize;
export const contentType = "image/png";
export const generateStaticParams = assistantParams;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const assistant = findAssistant((await params).id);
  return shareImage({ title: assistant?.heading ?? "An AI assistant you can text.", kicker: assistant?.lede });
}
