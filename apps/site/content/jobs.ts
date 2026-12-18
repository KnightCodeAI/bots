import { TEMPLATE_AREAS, TEMPLATES } from "@heygofer/protocol/templates";
import type { SiteBot } from "@/components/brand/crew";
import { JOB_SEARCH } from "@/content/job-search";
import type { PageSeo } from "@/seo/pages";

export type Job = (typeof TEMPLATES)[number];
export type Area = (typeof TEMPLATE_AREAS)[number];

export const JOBS = TEMPLATES;

export const AREAS: Area[] = ["Productivity", ...TEMPLATE_AREAS.filter((a) => a !== "Productivity")];

export const AREA_LABEL: Partial<Record<Area, string>> = {
  "Customer support": "Support",
  "Operations and finance": "Finance",
  "Recruiting and people": "Hiring",
};

export const areaLabel = (area: string) => AREA_LABEL[area as Area] ?? area;

export const areaId = (area: string) => area.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export const APP_LABEL: Record<string, string> = {
  github: "GitHub",
  slack: "Slack",
  linear: "Linear",
  sentry: "Sentry",
  bigquery: "BigQuery",
  notion: "Notion",
  buffer: "Buffer",
  "search-console": "Search Console",
  semrush: "Semrush",
  mailchimp: "Mailchimp",
  zendesk: "Zendesk",
  intercom: "Intercom",
  hubspot: "HubSpot",
  gmail: "Gmail",
  "google-calendar": "Google Calendar",
  airtable: "Airtable",
  "google-drive": "Google Drive",
  quickbooks: "QuickBooks",
  stripe: "Stripe",
  workday: "Workday",
  bamboohr: "BambooHR",
  salesforce: "Salesforce",
  outlook: "Outlook",
};

export const appLabel = (id: string) => APP_LABEL[id] ?? id;

export const asked = (line: string) => line.replace(/[:\s]+$/, "");

export const addressed = (text: string) => text.replace(/\bthe user's\b/gi, "your").replace(/\bthe user\b/gi, "you");

export const botOf = (job: Job): SiteBot => ({ name: job.name, shape: job.avatar.shape, color: job.avatar.color });

export const jobParams = () => JOBS.map((job) => ({ id: job.id }));

export const findJob = (id: string) => JOBS.find((job) => job.id === id);

export const jobPath = (job: Job) => `/jobs/${job.id}` as const;

export function jobSeo(job: Job): PageSeo {
  const { title, description } = JOB_SEARCH[job.id];
  return { path: jobPath(job), name: job.name, title, description };
}
