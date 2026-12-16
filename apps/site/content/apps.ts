import { logoUrl } from "@/components/brand/connector-logos";
import composio from "@/content/composio-apps.json";
import { type Category, INTEGRATIONS, integrationPath } from "@/content/integrations";

export const APP_GROUPS = [
  "Productivity",
  "Communication",
  "Sales and CRM",
  "Marketing",
  "Finance",
  "Support",
  "People",
  "Design and media",
  "Developer",
  "Data and research",
  "AI",
  "Other",
] as const;

export type AppGroup = (typeof APP_GROUPS)[number];

export type ListedApp = { id: string; name: string; group: AppGroup; href?: string; icon: string };

const CURATED_GROUPS: Record<Category, AppGroup> = {
  "Email and calendar": "Communication",
  Chat: "Communication",
  "Projects and tasks": "Productivity",
  "Code and issues": "Developer",
  "Cloud and infrastructure": "Developer",
  "Docs and files": "Productivity",
  Design: "Design and media",
  Data: "Data and research",
  "Research and docs": "Data and research",
  Marketing: "Marketing",
  Support: "Support",
  Sales: "Sales and CRM",
  Finance: "Finance",
  People: "People",
};

const ALIASES: Record<string, string> = { searchconsole: "googlesearchconsole" };

const key = (id: string) => {
  const plain = id.toLowerCase().replace(/[^a-z0-9]/g, "");
  return ALIASES[plain] ?? plain;
};

const fromComposio = new Map(
  (composio as { id: string; name: string; group: AppGroup }[]).map((app): [string, ListedApp] => [
    key(app.id),
    { ...app, icon: `/logos/apps/${app.id}.webp` },
  ]),
);

const curated = INTEGRATIONS.map((app): ListedApp => {
  const match = fromComposio.get(key(app.id));
  return {
    id: app.id,
    name: app.name,
    group: match?.group ?? CURATED_GROUPS[app.category],
    href: integrationPath(app),
    icon: match?.icon ?? logoUrl(app.id),
  };
});

const curatedKeys = new Set(curated.map((app) => key(app.id)));
const seenNames = new Set(curated.map((app) => app.name.toLowerCase()));

export const ALL_APPS: readonly ListedApp[] = [
  ...curated,
  ...[...fromComposio.values()].filter((app) => {
    const name = app.name.toLowerCase();
    if (curatedKeys.has(key(app.id)) || seenNames.has(name)) return false;
    seenNames.add(name);
    return true;
  }),
].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));

export const APP_COUNT = `${(Math.floor(ALL_APPS.length / 100) * 100).toLocaleString("en-US")}+`;

export const POPULAR_APPS = [
  "gmail",
  "googlecalendar",
  "slack",
  "notion",
  "github",
  "linear",
  "googledrive",
  "googlesheets",
  "hubspot",
  "outlook",
  "jira",
  "salesforce",
  "airtable",
  "asana",
  "stripe",
  "figma",
  "zoom",
  "calendly",
  "dropbox",
  "intercom",
  "googledocs",
  "clickup",
  "zendesk",
  "mailchimp",
].flatMap((id) => ALL_APPS.find((app) => key(app.id) === id) ?? []);
