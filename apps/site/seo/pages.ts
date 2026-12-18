import { ASSISTANTS, assistantSeo } from "@/content/assistants";
import { POSTS, postSeo } from "@/content/blog";
import { ALT_ENTRIES, altSeo, COMPETITORS, vsSeo } from "@/content/compare/registry";
import { DOCS, docSeo } from "@/content/docs";
import { APP_COUNT } from "@/content/apps";
import { INTEGRATIONS, integrationSeo } from "@/content/integrations";
import { JOBS, jobSeo } from "@/content/jobs";
import { TEAMS, teamSeo } from "@/content/teams";

export type PageSeo = {
  path: "/" | `/${string}`;
  name: string;
  title: string;
  description: string;
  share?: { title: string; description: string };
  indexed?: false;
  modified?: string;
};

export const PAGES = {
  home: {
    path: "/",
    name: "Home",
    title: "HeyGofer: open source AI personal assistant you text",
    description:
      "An AI personal assistant you text on iMessage, WhatsApp, Telegram or Slack. It has its own computer, signs in to sites, books, and asks before it pays.",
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
    title: `AI agent examples: ${JOBS.length} ready-made templates`,
    description: `${JOBS.length} ready-made AI agents for work and daily life: email, sales, support, hiring, code and more, each with its instructions, apps and routines set up.`,
  },
  integrations: {
    path: "/integrations",
    name: "Integrations",
    title: "Integrations: the apps your gofer works with",
    description: `Gmail, Slack, GitHub, Notion, HubSpot and ${APP_COUNT} more apps your gofer can use, plus any MCP server or API you add yourself.`,
  },
  compare: {
    path: "/compare",
    name: "Comparisons",
    title: "HeyGofer compared with other AI helpers",
    description:
      "AI agents compared from public sources: Grok Bot, Rakazo, OpenClaw, Hermes Agent, Muse, ChatGPT dots, Manus and more, with where each is the better choice.",
  },
  selfHost: {
    path: "/self-host",
    name: "Self-host",
    title: "Self-hosted AI assistant, open source: HeyGofer",
    description:
      "A self-hosted AI assistant you can run on your own server with one command, or on Railway. Open source under the AGPL, with your data and keys on your side.",
  },
  download: {
    path: "/download",
    name: "Download",
    title: "Get HeyGofer for web, phone and desktop",
    description:
      "Use HeyGofer in your browser, add it to your phone's home screen, text it from your chat apps, or install the desktop app on Windows, macOS or Linux.",
  },
  voice: {
    path: "/voice",
    name: "Voice",
    title: "AI voice assistant you can call and text",
    description:
      "An AI voice assistant you can call. Send voice notes and have replies read aloud, with voices from OpenAI, ElevenLabs, Deepgram, Cartesia and more.",
  },
  docs: {
    path: "/docs",
    name: "Docs",
    title: "HeyGofer docs: how your AI helper works",
    description:
      "How HeyGofer works: approvals, connected apps, chat apps, the computer, memory, skills, routines and running HeyGofer on your own server.",
  },
  blog: {
    path: "/blog",
    name: "Blog",
    title: "The HeyGofer blog: building an open source AI helper",
    description: "Posts on how HeyGofer works, how to self-host an AI assistant, and what we are building next, from the people who make it.",
  },
  changelog: {
    path: "/changelog",
    name: "Changelog",
    title: "Changelog: what's new in HeyGofer",
    description: "Every change to HeyGofer, newest first: new features, fixes and improvements to your gofers, the app and self-hosting.",
  },
  subprocessors: {
    path: "/subprocessors",
    name: "Subprocessors",
    title: "Subprocessors",
    description: "The companies that help run the hosted HeyGofer service, what data each one receives, and when they receive it.",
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

export const allPages = (): PageSeo[] => [
  ...Object.values<PageSeo>(PAGES),
  ...ASSISTANTS.map(assistantSeo),
  ...JOBS.map(jobSeo),
  ...INTEGRATIONS.map(integrationSeo),
  ...COMPETITORS.map(vsSeo),
  ...ALT_ENTRIES.map(altSeo),
  ...DOCS.map(docSeo),
  ...POSTS.map(postSeo),
  ...TEAMS.map(teamSeo),
];

export const indexedPages = (): PageSeo[] => allPages().filter((page) => page.indexed !== false);
