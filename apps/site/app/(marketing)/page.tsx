import { Apps } from "@/components/home/apps";
import { Capabilities } from "@/components/home/capabilities";
import { Closing } from "@/components/home/closing";
import { Compared } from "@/components/home/compared";
import { Control } from "@/components/home/control";
import { Errands } from "@/components/home/errands";
import { Faq } from "@/components/home/faq";
import { Hero } from "@/components/home/hero";
import { Jobs } from "@/components/home/jobs";
import { OpenSource } from "@/components/home/open-source";
import { Pricing } from "@/components/home/pricing";
import { FAQ } from "@/content/faq";
import { JsonLd } from "@/seo/json-ld";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";
import { faqPage, graph, organization, product, website } from "@/seo/structured-data";

export const metadata = pageMetadata(PAGES.home);

export default function Home() {
  return (
    <>
      <JsonLd data={graph(organization, website, product, faqPage(FAQ))} />
      <main>
        <Hero />
        <Errands />
        <Capabilities />
        <Control />
        <Apps />
        <Jobs />
        <Compared />
        <Pricing />
        <OpenSource />
        <Faq />
      </main>
      <Closing />
    </>
  );
}
