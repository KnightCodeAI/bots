import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Face } from "@/components/brand/bots";
import { ConnectorLogo } from "@/components/brand/connector-logo";
import { bubbleOf, inkOf } from "@/components/brand/crew";
import { Art } from "@/components/brand/illustrations";
import { CallToAction, FaqSection, Section } from "@/components/content/blocks";
import { JobCard } from "@/components/jobs/job-card";
import { JOB_SEARCH } from "@/content/job-search";
import { teamPath } from "@/content/teams";
import { addressed, appLabel, areaLabel, asked, botOf, findJob, JOBS, jobParams, jobSeo } from "@/content/jobs";
import { PLAN } from "@/content/pricing";
import { APP_URL, LAUNCHED, START } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";

type Params = { params: Promise<{ id: string }> };

export const generateStaticParams = jobParams;
export const instant = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const job = findJob((await params).id);
  return job ? pageMetadata(jobSeo(job)) : {};
}

const focusRing = "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export default async function JobPage({ params }: Params) {
  "use cache";
  const job = findJob((await params).id);
  if (!job) notFound();
  const bot = botOf(job);
  const { heading, questions } = JOB_SEARCH[job.id];
  const tint = `color-mix(in srgb, ${inkOf(bot)} 16%, #fff)`;
  const related = JOBS.filter((other) => other.area === job.area && other.id !== job.id).slice(0, 6);
  const starters = (job.starters ?? []).slice(0, 3);

  return (
    <main className="px-4 pt-10 pb-28 sm:px-8 sm:pt-16">
      <article className="mx-auto max-w-6xl">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16">
          <div>
            <a
              href={teamPath(job.area)}
              className={`inline-flex min-h-9 items-center rounded-full bg-white px-3.5 text-sm font-semibold text-ink-soft shadow-[0_0_0_1px_rgb(27_27_24/0.08)] hover:text-ink ${focusRing}`}
            >
              {areaLabel(job.area)} gofer
            </a>
            <h1 className="display mt-5 text-[clamp(2.4rem,5.4vw,4rem)] leading-[1.02] text-balance text-ink">{heading}</h1>
            <p className="mt-5 max-w-xl text-xl leading-relaxed text-pretty text-ink-soft">{job.description}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={APP_URL}
                className={`sticker-edge inline-flex min-h-12 items-center rounded-full bg-marker px-6 text-[17px] font-semibold text-ink transition-[rotate] duration-200 hover:-rotate-2 ${focusRing}`}
              >
                {LAUNCHED ? `Start with ${job.name}` : START}
              </a>
              <a href="/jobs" className={`inline-flex min-h-12 items-center rounded-full px-4 text-[16px] font-medium text-ink-soft hover:text-ink ${focusRing}`}>
                See all gofers
              </a>
            </div>
          </div>

          <div className="relative rounded-[40px] px-6 py-10 sm:px-10" style={{ background: tint }}>
            <div className="flex justify-center">
              <Face bot={bot} size={132} state="happy" />
            </div>
            <p className="display mt-4 text-center text-2xl text-ink">{job.name}</p>
            {starters.length > 0 && (
              <div className="mt-8">
                <p className="hand text-center text-[1.45rem] leading-none text-ink/70">try asking</p>
                <div className="mt-4 flex flex-col items-end gap-2">
                  {starters.map((line) => (
                    <p key={line} className="max-w-[88%] rounded-[20px] rounded-br-md px-4 py-2.5 text-[15px] leading-snug text-white" style={{ background: bubbleOf(bot) }}>
                      {asked(line)}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <Section id="what" title="What it does.">
          <div className="relative max-w-3xl rounded-[32px] bg-white p-7 shadow-[0_0_0_1px_rgb(27_27_24/0.06)] sm:p-10">
            <p aria-hidden="true" className="hand absolute -top-5 right-6 rotate-[3deg] text-[1.4rem] leading-none text-ink-soft">
              its instructions
            </p>
            <p className="text-[18px] leading-relaxed text-pretty text-ink">{addressed(job.instructions)}</p>
            <p className="mt-6 border-t border-ink/10 pt-5 text-[15px] text-ink-soft">
              Change them any time after you start it. Your gofer follows your approval settings for anything it changes outside its
              chat.
            </p>
          </div>
        </Section>

        {(job.routines.length > 0 || job.connectors.length > 0) && (
          <div className="mt-24 grid gap-4 sm:mt-32 lg:grid-cols-2">
            {job.routines.length > 0 && (
              <section aria-labelledby="routines" className="rounded-[32px] bg-[#c8f0d8] p-7 sm:p-9">
                <Art name="routines" className="-ml-2 h-24 w-auto" />
                <h2 id="routines" className="display mt-4 text-[clamp(1.5rem,2.6vw,2rem)] leading-[1.05] text-ink">
                  Runs on its own
                </h2>
                <ul className="mt-4 space-y-3">
                  {job.routines.map((routine) => (
                    <li key={routine.name} className="rounded-2xl bg-white/70 px-4 py-3">
                      <p className="font-semibold text-ink">{routine.name}</p>
                      <p className="mt-0.5 text-[15px] leading-snug text-ink/70">{routine.prompt}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {job.connectors.length > 0 && (
              <section aria-labelledby="apps" className="rounded-[32px] bg-[#d4e6ff] p-7 sm:p-9">
                <Art name="toggles" className="-ml-2 h-24 w-auto" />
                <h2 id="apps" className="display mt-4 text-[clamp(1.5rem,2.6vw,2rem)] leading-[1.05] text-ink">
                  Works with your apps
                </h2>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {job.connectors.map((id) => (
                    <li key={id}>
                      <a
                        href={`/integrations/${id}`}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-white py-1.5 pr-4 pl-2.5 text-[15px] font-medium text-ink transition-[rotate] duration-200 hover:-rotate-2 ${focusRing}`}
                      >
                        <ConnectorLogo id={id} className="size-5" />
                        {appLabel(id)}
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-[15px] leading-relaxed text-ink/70">
                  You sign in to each app yourself, and choose what your gofer may read or change there.
                </p>
              </section>
            )}
          </div>
        )}

        {questions && <FaqSection id="questions" title="Good questions." lede={`What people ask before they start ${job.name}.`} items={questions} bot={bot} />}

        {related.length > 0 && (
          <Section id="more" title={`More ${areaLabel(job.area).toLowerCase()} gofers.`}>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((other) => (
                <li key={other.id}>
                  <JobCard job={other} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        <CallToAction title={`Put ${job.name} to work.`} body={`It works on its own computer and asks before it acts. Try HeyGofer free for ${PLAN.trialDays} days.`} />
      </article>
    </main>
  );
}
