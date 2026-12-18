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
      title: "Open source Grok Bot alternatives: 8 compared",
      description:
        "Eight Grok Bot alternatives compared: which are free, open source or self-hosted, which work in WhatsApp or iMessage, and what each one costs.",
      share: "Eight Grok Bot alternatives, compared.",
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

type Alternatives = Omit<Competitor, "vs"> & { picks: readonly string[] };

export const ALTERNATIVES = [
  {
    slug: "openclaw",
    name: "OpenClaw",
    maker: "OpenClaw Foundation",
    site: "https://openclaw.ai",
    picks: ["hermes-agent", "rakazo", "mausbot", "dusk-bot", "grok-bot"],
    alt: {
      title: "OpenClaw alternatives: 6 compared (2026)",
      description:
        "Six OpenClaw alternatives compared: which are open source, which are hosted for you, how each one asks before acting, and where OpenClaw is better.",
      share: "Six OpenClaw alternatives, compared.",
    },
  },
  {
    slug: "hermes-agent",
    name: "Hermes Agent",
    maker: "Nous Research",
    site: "https://hermesagent.com",
    picks: ["openclaw", "rakazo", "mausbot", "dusk-bot", "grok-bot"],
    alt: {
      title: "Hermes Agent alternatives: 6 compared (2026)",
      description:
        "Six Hermes Agent alternatives compared: open source and hosted options, chat apps, approvals, prices, and when Hermes Agent is still the better pick.",
      share: "Six Hermes Agent alternatives, compared.",
    },
  },
  {
    slug: "muse",
    name: "Muse",
    maker: "Meta",
    site: "https://muse.ai",
    picks: ["chatgpt-dots", "grok-bot", "poke", "openclaw", "rakazo"],
    alt: {
      title: "Meta Muse alternatives: 6 AI agents compared",
      description:
        "Six alternatives to Muse, Meta's personal AI agent: open source picks, agents that work outside the US, which models they use, and what each costs.",
      share: "Six alternatives to Meta's Muse.",
    },
  },
  {
    slug: "chatgpt-dots",
    name: "ChatGPT dots",
    maker: "OpenAI",
    site: "https://openai.com/index/introducing-dots/",
    picks: ["muse", "grok-bot", "claude-cowork", "openclaw", "rakazo"],
    alt: {
      title: "ChatGPT dots and agent alternatives: 6 compared",
      description:
        "Six alternatives to ChatGPT dots and ChatGPT agent mode: open source and free options, other AI models, chat apps, and what each one costs.",
      share: "Six alternatives to ChatGPT dots.",
    },
  },
  {
    slug: "manus",
    name: "Manus",
    maker: "Manus AI",
    site: "https://manus.im",
    picks: ["perplexity-computer", "openclaw", "rakazo", "grok-bot", "claude-cowork"],
    alt: {
      title: "Manus AI alternatives: open source and free",
      description:
        "Six Manus AI alternatives compared, with open source and free ones first: where each agent's computer runs, how credits work, and what each costs.",
      share: "Six Manus alternatives, compared.",
    },
  },
  {
    slug: "lindy",
    name: "Lindy",
    maker: "Lindy",
    site: "https://www.lindy.ai",
    picks: ["poke", "grok-bot", "rakazo", "copilotkit-openbot", "chatgpt-dots"],
    alt: {
      title: "Lindy AI alternatives: 6 compared on price",
      description:
        "Six Lindy AI alternatives compared on price, credits, chat apps and hosting, with the open source ones you can run free and where Lindy does more.",
      share: "Six Lindy alternatives, compared on price.",
    },
  },
  {
    slug: "claude-cowork",
    name: "Claude Cowork",
    maker: "Anthropic",
    site: "https://claude.com/product/cowork",
    picks: ["openclaw", "chatgpt-dots", "manus", "mausbot", "rakazo"],
    alt: {
      title: "Claude Cowork alternatives: open source and free",
      description:
        "Six Claude Cowork alternatives compared: open source and free options, agents that use other AI models, and which ones you can text from your phone.",
      share: "Six Claude Cowork alternatives, compared.",
    },
  },
  {
    slug: "perplexity-computer",
    name: "Perplexity Computer",
    maker: "Perplexity",
    site: "https://www.perplexity.ai",
    picks: ["manus", "claude-cowork", "openclaw", "grok-bot", "rakazo"],
    alt: {
      title: "Perplexity Computer alternatives, 6 compared",
      description:
        "Six Perplexity Computer alternatives compared: open source, local and cheaper options, how credits are charged, and where Perplexity is stronger.",
      share: "Six Perplexity Computer alternatives.",
    },
  },
  {
    slug: "poke",
    name: "Poke",
    maker: "The Interaction Company",
    site: "https://poke.com",
    picks: ["muse", "lindy", "openclaw", "hermes-agent", "chatgpt-dots"],
    alt: {
      title: "Poke AI alternatives you can text: 6 compared",
      description:
        "Six alternatives to Poke, the AI assistant in your texts: which work in iMessage, WhatsApp or Telegram, which are open source, and what each costs.",
      share: "Six alternatives to Poke you can text.",
    },
  },
] as const satisfies readonly Alternatives[];

export type AlternativeSlug = (typeof ALTERNATIVES)[number]["slug"];
export type ListingSlug = CompetitorSlug | AlternativeSlug;

export const vsPath = (slug: string) => `/vs/${slug}` as const;
export const altPath = (slug: string) => `/alternatives/${slug}` as const;

export const compareParams = () => COMPETITORS.map((competitor) => ({ slug: competitor.slug }));

export type AltEntry = { slug: ListingSlug; name: string; maker: string; alt: CompareSeo; hasVs: boolean; picks: readonly ListingSlug[] };

const GROK_PICKS: readonly ListingSlug[] = ["rakazo", "openclaw", "hermes-agent", "mausbot", "dusk-bot", "copilotkit-openbot", "openbot-run"];

const rivalsOf = (slug: CompetitorSlug): readonly ListingSlug[] =>
  slug === "grok-bot" ? GROK_PICKS : COMPETITORS.map((other) => other.slug).filter((other) => other !== slug);

export const ALT_ENTRIES: readonly AltEntry[] = [
  ...COMPETITORS.map(({ slug, name, maker, alt }) => ({ slug, name, maker, alt, hasVs: true, picks: rivalsOf(slug) })),
  ...ALTERNATIVES.map(({ slug, name, maker, alt, picks }) => ({ slug, name, maker, alt, hasVs: false, picks })),
];

export const altParams = () => ALT_ENTRIES.map((entry) => ({ slug: entry.slug }));

export const findAlt = (slug: string) => ALT_ENTRIES.find((entry) => entry.slug === slug);

export type CompetitorEntry = (typeof COMPETITORS)[number];

export const findCompetitor = (slug: string): CompetitorEntry | undefined => COMPETITORS.find((competitor) => competitor.slug === slug);

export const vsSeo = (competitor: Competitor): PageSeo => ({
  path: vsPath(competitor.slug),
  name: `${competitor.name} vs HeyGofer`,
  title: competitor.vs.title,
  description: competitor.vs.description,
});

export const altSeo = (competitor: AltEntry): PageSeo => ({
  path: altPath(competitor.slug),
  name: `${competitor.name} alternatives`,
  title: competitor.alt.title,
  description: competitor.alt.description,
});
