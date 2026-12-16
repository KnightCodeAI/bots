import type { ReactNode } from "react";
import { Analytics } from "@/components/site/analytics";
import { SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = { metadataBase: new URL(SITE.url), ...pageMetadata(PAGES.demo) };

export default function DemoLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="light">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
