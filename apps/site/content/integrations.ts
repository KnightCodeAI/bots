import { JOBS } from "@/content/jobs";
import type { PageSeo } from "@/seo/pages";

export const CATEGORIES = [
  "Email and calendar",
  "Chat",
  "Code and issues",
  "Docs and files",
  "Data",
  "Marketing",
  "Support",
  "Sales",
  "Finance",
  "People",
] as const;

export type Category = (typeof CATEGORIES)[number];

export type Integration = {
  id: string;
  name: string;
  category: Category;
  about: string;
  tasks: readonly [string, string, string];
};

export const INTEGRATIONS: readonly Integration[] = [
  {
    id: "gmail",
    name: "Gmail",
    category: "Email and calendar",
    about: "Google's email.",
    tasks: ["Sort your unread mail and tell you what needs a reply", "Draft replies in your voice for you to check", "Watch for mail from someone and flag it when it lands"],
  },
  {
    id: "outlook",
    name: "Outlook",
    category: "Email and calendar",
    about: "Microsoft's email and calendar.",
    tasks: ["Triage your inbox and summarise what matters", "Draft replies and follow-ups for you to send", "Check your calendar before it suggests a meeting time"],
  },
  {
    id: "google-calendar",
    name: "Google Calendar",
    category: "Email and calendar",
    about: "Google's calendar.",
    tasks: ["Tell you what your day looks like each morning", "Find a time that works and hold it for you", "Spot clashes and double bookings before they bite"],
  },
  {
    id: "slack",
    name: "Slack",
    category: "Chat",
    about: "Team chat.",
    tasks: ["Talk to your gofer in a direct message or a channel", "Post summaries and reports where your team will see them", "Catch you up on the threads you missed"],
  },
  {
    id: "github",
    name: "GitHub",
    category: "Code and issues",
    about: "Code hosting, pull requests and issues.",
    tasks: ["Review pull requests for bugs, risks and missing tests", "Triage new issues and find duplicates", "Write release notes from merged pull requests"],
  },
  {
    id: "linear",
    name: "Linear",
    category: "Code and issues",
    about: "Issue tracking for product teams.",
    tasks: ["Turn bug reports and requests into well-written issues", "Suggest labels, owners and priorities for new issues", "Summarise what shipped and what is stuck this week"],
  },
  {
    id: "sentry",
    name: "Sentry",
    category: "Code and issues",
    about: "Error and performance monitoring.",
    tasks: ["Compare today's errors with last week and flag what got worse", "Match a new error to the release that likely caused it", "Write a short note on who is affected, with the evidence"],
  },
  {
    id: "notion",
    name: "Notion",
    category: "Docs and files",
    about: "Docs, wikis and project notes.",
    tasks: ["Write up meeting notes and decisions into your workspace", "Keep a page up to date from what your gofer finds", "Find the doc that answers a question and quote it"],
  },
  {
    id: "google-drive",
    name: "Google Drive",
    category: "Docs and files",
    about: "Google's file storage, Docs and Sheets.",
    tasks: ["Find the file you mean and pull out what you need", "Save reports and drafts into the right folder", "Read a long document and give you the short version"],
  },
  {
    id: "airtable",
    name: "Airtable",
    category: "Data",
    about: "Spreadsheet-style databases.",
    tasks: ["Add and update records as work comes in", "Answer questions from your base in plain words", "Spot missing or out-of-date entries and list them"],
  },
  {
    id: "bigquery",
    name: "BigQuery",
    category: "Data",
    about: "Google's data warehouse.",
    tasks: ["Answer a data question by writing and running the query", "Track the metrics you care about on a schedule", "Explain a sudden change in a number, with the query behind it"],
  },
  {
    id: "buffer",
    name: "Buffer",
    category: "Marketing",
    about: "Social media scheduling.",
    tasks: ["Draft posts for each channel from one idea", "Plan a week of posts for you to approve", "Queue approved posts at the right times"],
  },
  {
    id: "search-console",
    name: "Search Console",
    category: "Marketing",
    about: "Google's search performance reports.",
    tasks: ["Report which pages gained or lost search traffic", "Find pages with high impressions and low clicks", "Flag indexing problems as they appear"],
  },
  {
    id: "semrush",
    name: "Semrush",
    category: "Marketing",
    about: "Keyword and competitor research.",
    tasks: ["Research keywords for a page you are planning", "Compare your rankings with a competitor's", "Suggest topics with real search demand"],
  },
  {
    id: "mailchimp",
    name: "Mailchimp",
    category: "Marketing",
    about: "Email newsletters and campaigns.",
    tasks: ["Draft a newsletter from your recent updates", "Report how your last campaigns performed", "Tidy lists and segments before a send"],
  },
  {
    id: "zendesk",
    name: "Zendesk",
    category: "Support",
    about: "Customer support tickets.",
    tasks: ["Draft replies to new tickets for an agent to check", "Tag and route tickets to the right person", "Summarise the week's top problems from tickets"],
  },
  {
    id: "intercom",
    name: "Intercom",
    category: "Support",
    about: "Customer messaging and support.",
    tasks: ["Suggest answers to customer conversations", "Spot questions that keep coming back", "Turn common answers into help articles"],
  },
  {
    id: "hubspot",
    name: "HubSpot",
    category: "Sales",
    about: "CRM for marketing and sales.",
    tasks: ["Log calls and emails against the right contact", "Remind you about deals that have gone quiet", "Research a company before your meeting"],
  },
  {
    id: "salesforce",
    name: "Salesforce",
    category: "Sales",
    about: "CRM for sales teams.",
    tasks: ["Keep opportunities up to date after each call", "Summarise an account before a meeting", "List the deals that need attention this week"],
  },
  {
    id: "quickbooks",
    name: "QuickBooks",
    category: "Finance",
    about: "Accounting for small businesses.",
    tasks: ["Chase unpaid invoices with polite reminders", "Match receipts to transactions", "Summarise this month's income and spending"],
  },
  {
    id: "stripe",
    name: "Stripe",
    category: "Finance",
    about: "Online payments.",
    tasks: ["Report revenue, refunds and failed payments", "Flag payments at risk before they lapse", "Look up a customer's payment history when they ask"],
  },
  {
    id: "workday",
    name: "Workday",
    category: "People",
    about: "HR and people management.",
    tasks: ["Answer people questions from your HR records", "Prepare onboarding steps for a new starter", "Remind managers about reviews that are due"],
  },
  {
    id: "bamboohr",
    name: "BambooHR",
    category: "People",
    about: "HR software for small and medium businesses.",
    tasks: ["Set up onboarding tasks for new hires", "Answer questions about time off and policies", "Keep employee records tidy and current"],
  },
];

export const findIntegration = (id: string) => INTEGRATIONS.find((app) => app.id === id);

export const integrationParams = () => INTEGRATIONS.map((app) => ({ id: app.id }));

export const integrationPath = (app: Integration) => `/integrations/${app.id}` as const;

export const categoryId = (category: Category) => category.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export const jobsUsing = (app: Integration) => JOBS.filter((job) => job.connectors.includes(app.id));

const lower = (task: string) => task.charAt(0).toLowerCase() + task.slice(1);

export function integrationSeo(app: Integration): PageSeo {
  const both = `Connect ${app.name} to HeyGofer and your AI helper can ${lower(app.tasks[0])} and ${lower(app.tasks[1])}, within limits you set.`;
  const one = `Connect ${app.name} to HeyGofer and your AI helper can ${lower(app.tasks[0])}, within limits you set.`;
  return {
    path: integrationPath(app),
    name: app.name,
    title: `AI assistant for ${app.name}`,
    description: both.length <= 160 ? both : one,
  };
}
