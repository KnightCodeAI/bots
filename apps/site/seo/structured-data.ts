import { PLAN } from "@/content/pricing";
import { LAUNCHED, SITE } from "@/lib/site";

type Node = Record<string, unknown>;

const organizationId = `${SITE.url}/#organization`;

export const organization: Node = {
  "@type": "Organization",
  "@id": organizationId,
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/logo.png`,
  email: SITE.supportEmail,
  sameAs: [SITE.github, "https://x.com/heygoferapp"],
};

export const website: Node = {
  "@type": "WebSite",
  "@id": `${SITE.url}/#website`,
  name: SITE.name,
  alternateName: "Hey Gofer",
  url: SITE.url,
  publisher: { "@id": organizationId },
};

export const product: Node = {
  "@type": "SoftwareApplication",
  name: SITE.name,
  url: SITE.url,
  description: SITE.summary,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web, Windows, macOS, Linux",
  publisher: { "@id": organizationId },
  offers: {
    "@type": "Offer",
    url: `${SITE.url}/pricing`,
    price: PLAN.price,
    priceCurrency: PLAN.currency,
    availability: LAUNCHED ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
    priceSpecification: {
      "@type": "UnitPriceSpecification",
      price: PLAN.price,
      priceCurrency: PLAN.currency,
      billingDuration: "P1M",
    },
  },
};

export const faqPage = (questions: readonly (readonly [string, string])[]): Node => ({
  "@type": "FAQPage",
  mainEntity: questions.map(([question, answer]) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
});

export const graph = (...nodes: Node[]) => ({ "@context": "https://schema.org", "@graph": nodes });
