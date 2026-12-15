import { PAGES } from "@/seo/pages";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = PAGES.subprocessors.title;
export const size = shareImageSize;
export const contentType = "image/png";

export default function Image() {
  return shareImage({ title: "Subprocessors.", kicker: "Who helps run the hosted HeyGofer, and what each one receives." });
}
