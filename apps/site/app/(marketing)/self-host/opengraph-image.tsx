import { PAGES } from "@/seo/pages";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = PAGES.selfHost.title;
export const size = shareImageSize;
export const contentType = "image/png";

export default function Image() {
  return shareImage({ title: "Run HeyGofer on your own server.", kicker: "Open source under the AGPL. One command, or one click on Railway." });
}
