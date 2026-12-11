import { PLAN } from "@/content/pricing";
import { SITE } from "@/lib/site";

type Node = Record<string, unknown>;

const organizationId = `${SITE.url}/#organization`;

export const organization: Node = {
  "@type": "Organization",
  "@id": organizationId,
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/icon.png`,
  email: SITE.supportEmail,
};

export const website: Node = {
  "@type": "WebSite",
  "@id": `${SITE.url}/#website`,
  name: SITE.name,
  url: SITE.url,
  publisher: { "@id": organizationId },
};

export const product: Node = {
  "@type": "SoftwareApplication",
  name: SITE.name,
  url: SITE.url,
  description: SITE.summary,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  publisher: { "@id": organizationId },
  offers: {
    "@type": "Offer",
    url: `${SITE.url}/#pricing`,
    price: PLAN.price,
    priceCurrency: PLAN.currency,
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

export const breadcrumbs = (trail: readonly { name: string; path: string }[]): Node => ({
  "@type": "BreadcrumbList",
  itemListElement: trail.map((crumb, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: crumb.name,
    item: `${SITE.url}${crumb.path === "/" ? "" : crumb.path}`,
  })),
});

export const graph = (...nodes: Node[]) => ({ "@context": "https://schema.org", "@graph": nodes });
