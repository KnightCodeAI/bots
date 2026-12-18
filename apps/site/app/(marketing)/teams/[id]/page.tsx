import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CallToAction, Section } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { AppTile } from "@/components/integrations/app-tile";
import { JobCard } from "@/components/jobs/job-card";
import { INTEGRATIONS } from "@/content/integrations";
import { findTeam, TEAMS, teamJobs, teamParams, teamPath, teamSeo } from "@/content/teams";
import { pageMetadata } from "@/seo/metadata";

type Params = { params: Promise<{ id: string }> };

export const generateStaticParams = teamParams;
export const instant = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const team = findTeam((await params).id);
  return team ? pageMetadata(teamSeo(team)) : {};
}

const chip =
  "inline-flex min-h-10 items-center rounded-full bg-white px-4 text-[15px] font-medium text-ink-soft shadow-[0_0_0_1px_rgb(27_27_24/0.08)] hover:text-ink focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export default async function TeamPage({ params }: Params) {
  "use cache";
  const team = findTeam((await params).id);
  if (!team) notFound();
  const jobs = teamJobs(team);
  const apps = INTEGRATIONS.filter((app) => jobs.some((job) => job.connectors.includes(app.id)));

  return (
    <ContentPage heading={team.heading} lede={team.lede}>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {jobs.map((job) => (
          <li key={job.id}>
            <JobCard job={job} />
          </li>
        ))}
      </ul>

      {apps.length > 0 && (
        <Section id="apps" title="The apps they work in." lede="Connect an app once, then choose which gofers may use it and what they may do there.">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {apps.map((app) => (
              <li key={app.id}>
                <AppTile app={app} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section id="other-teams" title="AI agents for other teams.">
        <ul className="flex flex-wrap gap-2">
          {TEAMS.filter((other) => other !== team).map((other) => (
            <li key={other.id}>
              <a href={teamPath(other.area)} className={chip}>
                {other.area}
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <CallToAction title="Put a gofer on your team." body="Start from one of these, or describe the job in plain words. It asks before it acts." />
    </ContentPage>
  );
}
