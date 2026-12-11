import { INTEGRATIONS, integrationSeo } from "@/content/integrations";
import { JOBS, jobSeo } from "@/content/jobs";

export type PageSeo = {
  path: "/" | `/${string}`;
  name: string;
  title: string;
  description: string;
  share?: { title: string; description: string };
  indexed?: false;
};

export const PAGES = {
  home: {
    path: "/",
    name: "Home",
    title: "HeyGofer: an AI helper you text to run your errands",
    description:
      "Text your gofer from iMessage, WhatsApp, Telegram or Slack. It has its own computer, signs in to sites, books, chases and fills forms, and asks before it pays.",
    share: {
      title: "Text a gofer. It runs the errand.",
      description: "An AI helper with its own computer. Text it from the chat app you already use and it gets the errand done.",
    },
  },
  pricing: {
    path: "/pricing",
    name: "Pricing",
    title: "Pricing: one plan, $10 a month",
    description:
      "One plan for $10 a month: 60 hours on your gofer's own computer, 10 GB for files, routines, memory and every app. Try it free for 3 days.",
  },
  security: {
    path: "/security",
    name: "Security",
    title: "Security: how your gofer stays in your control",
    description:
      "How HeyGofer asks before it acts, keeps your passwords away from the AI, encrypts your vault and never buys anything without your confirmation.",
  },
  jobs: {
    path: "/jobs",
    name: "Gofers",
    title: "Ready-made AI assistants for every job",
    description: `${JOBS.length} ready-made gofers for engineering, sales, support, hiring and more, each with its instructions, apps and routines set up.`,
  },
  integrations: {
    path: "/integrations",
    name: "Integrations",
    title: "Integrations: the apps your gofer works with",
    description: `Gmail, Slack, GitHub, Notion, HubSpot and ${INTEGRATIONS.length - 5} more apps your gofer can use, plus any MCP server or API you add yourself.`,
  },
  vsGrokBot: {
    path: "/vs/grok-bot",
    name: "Grok Bot vs HeyGofer",
    title: "Grok Bot vs HeyGofer: the open source alternative",
    description:
      "Grok Bot vs HeyGofer from public sources: open source code, self-hosting, any AI model, iMessage and WhatsApp, price, and what Grok Bot does better.",
  },
  altGrokBot: {
    path: "/alternatives/grok-bot",
    name: "Grok Bot alternatives",
    title: "Open source Grok Bot alternatives: 5 compared",
    description:
      "Five Grok Bot alternatives compared: HeyGofer, Rakazo, Dusk Bot, MausBot and OpenBot. Which are open source, which you can self-host, and prices.",
  },
  about: {
    path: "/about",
    name: "About",
    title: "About HeyGofer",
    description: "HeyGofer is an AI helper with its own computer, built by an independent developer in India. Why it exists and how it works.",
  },
  contact: {
    path: "/contact",
    name: "Contact",
    title: "Contact and support",
    description: "How to reach HeyGofer for help with your account, billing, a security report, a privacy request or anything else.",
  },
  privacy: {
    path: "/privacy",
    name: "Privacy policy",
    title: "Privacy policy",
    description: "What HeyGofer collects, why, which services process it, how long it is kept, and how to see, export or delete your data.",
  },
  terms: {
    path: "/terms",
    name: "Terms of service",
    title: "Terms of service",
    description:
      "The terms for using HeyGofer: your account, your content, what your gofer does on your behalf, billing, and the limits of our liability.",
  },
  refunds: {
    path: "/refunds",
    name: "Refunds and cancellation",
    title: "Refund and cancellation policy",
    description: "How the free trial, cancelling and refunds work for HeyGofer's $10 monthly plan and for prepaid credits.",
  },
  demo: {
    path: "/demo",
    name: "App demo",
    title: "App demo",
    description: "The HeyGofer app running in your browser with sample data: chats, approvals, routines and the bot's own computer.",
    indexed: false,
  },
} as const satisfies Record<string, PageSeo>;

export const allPages = (): PageSeo[] => [...Object.values<PageSeo>(PAGES), ...JOBS.map(jobSeo), ...INTEGRATIONS.map(integrationSeo)];

export const indexedPages = (): PageSeo[] => allPages().filter((page) => page.indexed !== false);
