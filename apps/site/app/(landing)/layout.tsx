import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Caveat, Libre_Franklin } from "next/font/google";
import "../globals.css";

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz", "wdth"],
});

const body = Libre_Franklin({
  variable: "--font-franklin",
  subsets: ["latin"],
});

const hand = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://heygofer.app"),
  title: "Gofer: an AI helper you text to run your errands",
  description:
    "Text Gofer from iMessage, WhatsApp, Telegram or Slack. It has its own computer, signs in to sites, books, chases and fills forms, and asks before it pays.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Gofer",
    title: "Text a gofer. It runs the errand.",
    description:
      "An AI helper with its own computer. Text it from the chat app you already use and it gets the errand done.",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#fafaf7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${hand.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
