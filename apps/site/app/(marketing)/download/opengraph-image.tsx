import { PAGES } from "@/seo/pages";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = PAGES.download.title;
export const size = shareImageSize;
export const contentType = "image/png";

export default function Image() {
  return shareImage({ title: "Get HeyGofer everywhere you are.", kicker: "Your browser, your phone, your chat apps and your desktop." });
}
