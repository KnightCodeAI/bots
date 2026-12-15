import type { PageSeo } from "@/seo/pages";

type CompareSeo = { title: string; description: string; share: string };

export type Competitor = { slug: string; name: string; maker: string; site: string; vs: CompareSeo; alt: CompareSeo };

export const COMPETITORS = [
  {
    slug: "grok-bot",
    name: "Grok Bot",
    maker: "xAI",
    site: "https://x.ai/bot",
    vs: {
      title: "Grok Bot vs HeyGofer: the open source alternative (2026)",
      description:
        "Grok Bot vs HeyGofer from public sources: open source code, self-hosting, any AI model, iMessage and WhatsApp, price, and what Grok Bot does better.",
      share: "Grok Bot vs HeyGofer, the open source alternative.",
    },
    alt: {
      title: "Open source Grok Bot alternatives: 6 compared",
      description:
        "Six Grok Bot alternatives compared: which are open source, which you can host yourself, which work in WhatsApp or iMessage, and what each costs.",
      share: "Six Grok Bot alternatives, compared.",
    },
  },
  {
    slug: "rakazo",
    name: "Rakazo",
    maker: "Rakazo",
    site: "https://rakazo.com",
    vs: {
      title: "Rakazo vs HeyGofer: price, chat apps and hosting (2026)",
      description:
        "Rakazo vs HeyGofer from public sources: hosted price and computer time, chat apps, AI models, self-hosting, approvals, and what Rakazo does better.",
      share: "Rakazo vs HeyGofer, two open source AI helpers.",
    },
    alt: {
      title: "Rakazo alternatives: 6 options compared (2026)",
      description:
        "Six Rakazo alternatives compared, open source and hosted: prices, where each runs, which chat apps you can use, and who each one suits.",
      share: "Six Rakazo alternatives, compared.",
    },
  },
  {
    slug: "dusk-bot",
    name: "Dusk Bot",
    maker: "Dusk Bot",
    site: "https://dusk.bot",
    vs: {
      title: "Dusk Bot vs HeyGofer: chat apps, license and cloud (2026)",
      description:
        "Dusk Bot vs HeyGofer from public sources: where you talk to your bots, work licenses, cloud price, AI models, approvals, and what Dusk Bot does better.",
      share: "Dusk Bot vs HeyGofer, compared.",
    },
    alt: {
      title: "Dusk Bot alternatives: 6 options compared (2026)",
      description:
        "Six Dusk Bot alternatives compared: which allow work use without a paid license, which you can text from chat apps, and what each costs.",
      share: "Six Dusk Bot alternatives, compared.",
    },
  },
  {
    slug: "mausbot",
    name: "MausBot",
    maker: "MausBot",
    site: "https://mausbot.com",
    vs: {
      title: "MausBot vs HeyGofer: chat apps, setup and price (2026)",
      description:
        "MausBot vs HeyGofer from public sources: setup, chat apps, AI models, cloud price and computer hours, approvals, and what MausBot does better.",
      share: "MausBot vs HeyGofer, compared.",
    },
    alt: {
      title: "MausBot alternatives: 6 options compared (2026)",
      description:
        "Six MausBot alternatives compared: open source and hosted options, which work in Telegram or iMessage today, prices, and who each suits.",
      share: "Six MausBot alternatives, compared.",
    },
  },
  {
    slug: "copilotkit-openbot",
    name: "OpenBot by CopilotKit",
    maker: "CopilotKit",
    site: "https://open.bot",
    vs: {
      title: "OpenBot by CopilotKit vs HeyGofer: who each is for (2026)",
      description:
        "OpenBot by CopilotKit vs HeyGofer from public sources: company or personal use, self-hosting, licenses, chat apps, price per user, and AI models.",
      share: "OpenBot by CopilotKit vs HeyGofer, compared.",
    },
    alt: {
      title: "OpenBot by CopilotKit alternatives (2026)",
      description:
        "Six alternatives to OpenBot by CopilotKit, open source and hosted, compared for one person or a small team: price, chat apps and self-hosting.",
      share: "Six alternatives to OpenBot by CopilotKit.",
    },
  },
  {
    slug: "openbot-run",
    name: "OpenBot (openbot.run)",
    maker: "Nightly Labs",
    site: "https://openbot.run",
    vs: {
      title: "OpenBot (openbot.run) vs HeyGofer: compared (2026)",
      description:
        "OpenBot at openbot.run vs HeyGofer from public sources: approvals, work licenses, hosted price, chat apps, coding agents, and who each one suits.",
      share: "OpenBot (openbot.run) vs HeyGofer, compared.",
    },
    alt: {
      title: "OpenBot (openbot.run) alternatives (2026)",
      description:
        "Six alternatives to OpenBot at openbot.run compared: which ask before acting, which allow work use for free, prices, and where each runs.",
      share: "Six alternatives to OpenBot (openbot.run).",
    },
  },
] as const satisfies readonly Competitor[];

export type CompetitorSlug = (typeof COMPETITORS)[number]["slug"];

export const vsPath = (slug: string) => `/vs/${slug}` as const;
export const altPath = (slug: string) => `/alternatives/${slug}` as const;

export const compareParams = () => COMPETITORS.map((competitor) => ({ slug: competitor.slug }));

export type CompetitorEntry = (typeof COMPETITORS)[number];

export const findCompetitor = (slug: string): CompetitorEntry | undefined => COMPETITORS.find((competitor) => competitor.slug === slug);

export const vsSeo = (competitor: Competitor): PageSeo => ({
  path: vsPath(competitor.slug),
  name: `${competitor.name} vs HeyGofer`,
  title: competitor.vs.title,
  description: competitor.vs.description,
});

export const altSeo = (competitor: Competitor): PageSeo => ({
  path: altPath(competitor.slug),
  name: `${competitor.name} alternatives`,
  title: competitor.alt.title,
  description: competitor.alt.description,
});
