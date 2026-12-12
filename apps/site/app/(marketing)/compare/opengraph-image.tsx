import { PAGES } from "@/seo/pages";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = PAGES.compare.title;
export const size = shareImageSize;
export const contentType = "image/png";

export default function Image() {
  return shareImage({ title: "HeyGofer, compared.", kicker: "Grok Bot, Rakazo, Dusk Bot, MausBot and OpenBot, from public sources." });
}
