import type { Metadata } from "next";
import { Capabilities } from "@/components/home/capabilities";
import { Closing } from "@/components/home/closing";
import { Faq } from "@/components/home/faq";
import { Hero } from "@/components/home/hero";
import { Jobs } from "@/components/home/jobs";
import { Pricing } from "@/components/home/pricing";

export const metadata: Metadata = {
  title: { absolute: "Gofer: an AI helper you text to run your errands" },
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
};

export default function Home() {
  return (
    <>
      <main>
        <Hero />
        <Capabilities />
        <Jobs />
        <Pricing />
        <Faq />
      </main>
      <Closing />
    </>
  );
}
