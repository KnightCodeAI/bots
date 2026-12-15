import { PAGES } from "@/seo/pages";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = PAGES.voice.title;
export const size = shareImageSize;
export const contentType = "image/png";

export default function Image() {
  return shareImage({ title: "Talk to your gofer.", kicker: "Calls, voice notes and replies read aloud, in the voice you choose." });
}
