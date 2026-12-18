import { CallToAction, Section } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { JobCard } from "@/components/jobs/job-card";
import { ASSISTANTS, assistantPath } from "@/content/assistants";
import { AREAS, areaId, areaLabel, JOBS } from "@/content/jobs";
import { teamPath } from "@/content/teams";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.jobs);

const chip =
  "inline-flex min-h-10 items-center rounded-full bg-white px-4 text-[15px] font-medium text-ink-soft shadow-[0_0_0_1px_rgb(27_27_24/0.08)] hover:text-ink focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export default function JobsPage() {
  return (
    <ContentPage
      heading="AI agent examples you can start from"
      lede={`A gofer for every job: ${JOBS.length} ready-made AI agents, each with its instructions, apps and routines set up. Start from one and make it yours, or describe your own.`}
    >
      <nav aria-label="Kinds of work">
        <ul className="flex flex-wrap gap-2">
          {AREAS.map((area) => (
            <li key={area}>
              <a href={`#${areaId(area)}`} className={chip}>
                {areaLabel(area)}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {AREAS.map((area) => {
        const jobs = JOBS.filter((job) => job.area === area);
        return (
          <section key={area} aria-labelledby={areaId(area)} className="mt-20">
            <div className="flex items-baseline justify-between gap-4 border-b border-ink/10 pb-4">
              <h2 id={areaId(area)} className="display text-[clamp(1.8rem,3.6vw,2.6rem)] leading-[1.05] text-ink">
                {area}
              </h2>
              <a href={teamPath(area)} className="text-[15px] font-medium text-ink-soft underline decoration-1 underline-offset-[0.2em] hover:text-ink">
                {jobs.length} gofers for {areaLabel(area).toLowerCase()}
              </a>
            </div>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.map((job) => (
                <li key={job.id}>
                  <JobCard job={job} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <Section id="more-ways" title="More ways to use an AI agent.">
        <ul className="flex flex-wrap gap-2">
          {ASSISTANTS.map((assistant) => (
            <li key={assistant.id}>
              <a href={assistantPath(assistant)} className={chip}>
                {assistant.heading}
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <CallToAction title="Don't see your job?" body="Start a blank gofer and give it your own instructions in plain words." />
    </ContentPage>
  );
}
