import { readFileSync } from "node:fs";
import { join } from "node:path";
import { marked } from "marked";
import type { PageSeo } from "@/seo/pages";

export type Doc = { slug: string; title: string; group: DocGroup; source: string; description: string };

export const DOC_GROUPS = ["Start here", "Using your gofers", "Account", "Self-hosting"] as const;
export type DocGroup = (typeof DOC_GROUPS)[number];

const help = (slug: string) => `docs/help/${slug}.md`;

export const DOCS: readonly Doc[] = [
  {
    slug: "getting-started",
    title: "Getting started",
    group: "Start here",
    source: help("getting-started"),
    description: "Make your first gofer, connect your AI provider and apps, choose how it asks before acting, and start group chats with several gofers.",
  },
  {
    slug: "models",
    title: "AI providers and models",
    group: "Start here",
    source: help("models"),
    description: "Connect the AI provider you already pay for, by subscription sign-in or API key, pick each gofer's model, or run local models on your computer.",
  },
  {
    slug: "import",
    title: "Bringing an assistant over",
    group: "Start here",
    source: help("import"),
    description: "Make a gofer from an assistant you already use: paste its answer to one prompt, or bring a recipe or team file, then pick what comes with it.",
  },
  {
    slug: "approvals",
    title: "Approvals",
    group: "Using your gofers",
    source: help("approvals"),
    description: "How a gofer asks before it sends, posts, pays or edits anything outside its chat, and how to set the approval mode that suits you.",
  },
  {
    slug: "connectors",
    title: "Connected apps",
    group: "Using your gofers",
    source: help("connectors"),
    description: "Connect Gmail, Slack, GitHub and the rest, add more than one account per app, and choose which gofers may use each connection.",
  },
  {
    slug: "channels",
    title: "Chat apps and email",
    group: "Using your gofers",
    source: help("channels"),
    description: "Text your gofer from iMessage, WhatsApp, Telegram, Slack and more, and how each gofer's own email address and inbox work.",
  },
  {
    slug: "computer",
    title: "The computer",
    group: "Using your gofers",
    source: help("computer"),
    description: "Your gofers' cloud computer: when it wakes and sleeps, what it costs in time, and letting gofers use your own computer.",
  },
  {
    slug: "memory",
    title: "Memory",
    group: "Using your gofers",
    source: help("memory"),
    description: "How a gofer keeps notes about you and your work, recalls them before it answers, and how you read, download or delete them.",
  },
  {
    slug: "skills",
    title: "Skills",
    group: "Using your gofers",
    source: help("skills"),
    description: "Skills are written know-how a gofer reads when it does a task. Save one after a task, teach one by doing it, or add one from GitHub.",
  },
  {
    slug: "routines",
    title: "Routines",
    group: "Using your gofers",
    source: help("routines"),
    description: "Run a gofer on a schedule or when something happens, such as a new email or a GitHub event, with a grant for what it may do alone.",
  },
  {
    slug: "nudges",
    title: "Nudges",
    group: "Using your gofers",
    source: help("nudges"),
    description: "With automatic preparation on, a gofer reads its apps, prepares the work that needs you and messages you only when it is worth it.",
  },
  {
    slug: "pages",
    title: "Pages",
    group: "Using your gofers",
    source: help("pages"),
    description: "Gofers build pages: documents and live dashboards with text, tables, charts, files and buttons that you can open and share.",
  },
  {
    slug: "vault",
    title: "Vault",
    group: "Using your gofers",
    source: help("vault"),
    description: "The vault keeps API keys, logins with two-step codes and shell variables that your gofers use without ever seeing the stored values.",
  },
  {
    slug: "voice",
    title: "Voice",
    group: "Using your gofers",
    source: help("voice"),
    description: "Dictate messages, call your gofer and hear it talk back, and choose the voice, speed and language every gofer uses.",
  },
  {
    slug: "recordings",
    title: "Recordings",
    group: "Using your gofers",
    source: help("recordings"),
    description: "Send a gofer an audio or video recording and get a transcript, a summary, the decisions made and who does what next.",
  },
  {
    slug: "desktop",
    title: "The desktop app",
    group: "Using your gofers",
    source: help("desktop"),
    description: "The desktop app lets gofers run commands and use your screen on Windows, macOS or Linux, and reach AI models running on your computer.",
  },
  {
    slug: "account",
    title: "Your account",
    group: "Account",
    source: help("account"),
    description: "Sign in with a code, GitHub, Google or a passkey, see where you are signed in, export everything, or delete your account.",
  },
  {
    slug: "billing",
    title: "Usage and billing",
    group: "Account",
    source: help("billing"),
    description: "What HeyGofer charges for, what your own AI provider bills you for, and how to set a monthly spending limit on your account.",
  },
  {
    slug: "api",
    title: "API and agents",
    group: "Account",
    source: help("api"),
    description: "Reach your gofers from scripts and other AI agents with an API key or the MCP server, and what each kind of key may do.",
  },
  {
    slug: "self-host",
    title: "Running HeyGofer yourself",
    group: "Self-hosting",
    source: "infra/README.md",
    description: "Install HeyGofer on your own Linux server with Docker: the one-line installer, settings, sign-in, computers, backups and upgrades.",
  },
];

const HELP_DIR = join(process.cwd(), "..", "..", "docs", "help");
const SELF_HOST_GUIDE = join(process.cwd(), "..", "..", "infra", "README.md");

export const findDoc = (slug: string) => DOCS.find((doc) => doc.slug === slug);

export const docParams = () => DOCS.map((doc) => ({ slug: doc.slug }));

export const docPath = (doc: Doc) => `/docs/${doc.slug}` as const;

export const docSource = (doc: Doc) =>
  readFileSync(doc.source.startsWith("docs/help/") ? join(HELP_DIR, `${doc.slug}.md`) : SELF_HOST_GUIDE, "utf8");

export const docHtml = (doc: Doc) => marked.parse(docSource(doc).replace(/^# .*\n+/, ""), { async: false });

export const docSeo = (doc: Doc): PageSeo => ({ path: docPath(doc), name: doc.title, title: `${doc.title}: HeyGofer docs`, description: doc.description });
