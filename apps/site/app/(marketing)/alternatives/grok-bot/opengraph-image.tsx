import { PAGES } from "@/seo/pages";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = PAGES.altGrokBot.title;
export const size = shareImageSize;
export const contentType = "image/png";

export default function Image() {
  return shareImage({ title: PAGES.altGrokBot.title });
}
