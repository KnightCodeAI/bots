import { type Area, areaId, AREAS, JOBS } from "@/content/jobs";
import type { PageSeo } from "@/seo/pages";

export type Team = { area: Area; id: string; heading: string; lede: string; title: string; description: string };

const COPY: Record<Area, Omit<Team, "area" | "id">> = {
  Productivity: {
    heading: "AI agents for your own busywork",
    lede: "A morning briefing, a sorted inbox, meetings and travel booked, notes turned into a deck. It asks before it sends or books anything.",
    title: "AI agents for personal productivity",
    description: "Ready-made AI agents for your inbox, calendar, travel and morning briefing. They work on their own computer and ask before they send or book.",
  },
  Engineering: {
    heading: "AI agents for engineering teams",
    lede: "Review pull requests, triage issues, reproduce bugs, watch errors and build quick prototypes, in the repositories you choose.",
    title: "AI agents for software engineering teams",
    description: "Ready-made AI agents that review pull requests, triage issues, reproduce bugs and watch errors, in the GitHub repositories you choose.",
  },
  Design: {
    heading: "AI agents for designers",
    lede: "Explore directions for a brief, prototype animations, answer questions about designs and keep specs tidy.",
    title: "AI agents for UX and product designers",
    description: "Ready-made AI agents that explore directions for a brief, prototype animations, answer questions about designs and keep specs tidy.",
  },
  Marketing: {
    heading: "AI agents for marketing teams",
    lede: "Draft and schedule posts, write the newsletter, audit your pages for search, track competitors and review ad spend.",
    title: "AI agents for marketing teams",
    description: "Ready-made AI agents that draft social posts, write newsletters, audit your site for search, track competitors and review your ad spend.",
  },
  "Customer support": {
    heading: "AI agents for customer support",
    lede: "Sort new tickets, draft first replies, spot accounts at risk and answer your team's product questions from the docs.",
    title: "AI agents for customer support teams",
    description: "Ready-made AI agents that sort tickets, draft first replies, spot accounts at risk of churning and answer product questions from your docs.",
  },
  Product: {
    heading: "AI agents for product managers",
    lede: "Group feedback into themes with real quotes, keep one list of feature requests, watch a beta and find outdated docs.",
    title: "AI agents for product managers and teams",
    description: "Ready-made AI agents that group feedback into themes, track feature requests, watch beta adoption and find outdated or missing docs.",
  },
  "Operations and finance": {
    heading: "AI agents for finance and operations",
    lede: "Match receipts to spending, chase late invoices, track contract renewals and draft security questionnaires. Anything that moves money waits for you.",
    title: "AI agents for finance and operations teams",
    description: "Ready-made AI agents that match receipts, chase late invoices, track contract renewals and draft security questionnaires for your team.",
  },
  "Recruiting and people": {
    heading: "AI agents for recruiting and HR",
    lede: "Find candidates, screen applications against the role, book interviews and guide new hires through their first weeks.",
    title: "AI agents for recruiting and HR teams",
    description: "Ready-made AI agents that find candidates, screen applications, book interviews and guide new hires through their first weeks.",
  },
  Sales: {
    heading: "AI agents for sales teams",
    lede: "Research prospects, draft first emails, brief you before meetings, explain what is slipping in the pipeline and coach your calls.",
    title: "AI agents for sales teams and prospecting",
    description: "Ready-made AI agents that research prospects, draft outreach, prepare meeting briefs, explain your pipeline and give feedback on calls.",
  },
};

export const TEAMS: readonly Team[] = AREAS.map((area) => ({ area, id: areaId(area), ...COPY[area] }));

export const findTeam = (id: string) => TEAMS.find((team) => team.id === id);

export const teamParams = () => TEAMS.map((team) => ({ id: team.id }));

export const teamPath = (area: string) => `/teams/${areaId(area)}` as const;

export const teamJobs = (team: Team) => JOBS.filter((job) => job.area === team.area);

export const teamSeo = (team: Team): PageSeo => ({ path: teamPath(team.area), name: team.heading, title: team.title, description: team.description });
