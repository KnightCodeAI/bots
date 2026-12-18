import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@/components/site/analytics";
import { Libre_Franklin } from "next/font/google";
import localFont from "next/font/local";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { SITE } from "@/lib/site";
import "../globals.css";

const display = localFont({
  src: "../../assets/fonts/bricolage-grotesque-display.woff2",
  variable: "--font-bricolage",
  weight: "760",
  declarations: [{ prop: "font-stretch", value: "94%" }],
});

const body = Libre_Franklin({
  variable: "--font-franklin",
  subsets: ["latin"],
});

const hand = localFont({
  src: "../../assets/fonts/caveat-semibold.woff2",
  variable: "--font-caveat",
  weight: "600",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  applicationName: SITE.name,
  title: SITE.name,
};

export const viewport: Viewport = {
  themeColor: "#fafaf7",
};

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${hand.variable} antialiased`}>
      <body>
        <div className="relative z-10">
          <Header />
          {children}
          <Footer />
        </div>
        <Analytics />
      </body>
    </html>
  );
}
