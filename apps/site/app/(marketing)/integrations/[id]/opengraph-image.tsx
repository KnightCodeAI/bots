import { findIntegration, integrationParams, integrationTitle } from "@/content/integrations";
import { shareImage, shareImageSize } from "@/seo/share-image";

export const alt = "An app your HeyGofer assistant works with";
export const size = shareImageSize;
export const contentType = "image/png";
export const generateStaticParams = integrationParams;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const app = findIntegration((await params).id);
  return shareImage({ title: app ? integrationTitle(app) : "Your gofer, in your apps.", kicker: app?.about });
}
