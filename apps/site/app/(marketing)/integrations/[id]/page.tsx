import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Face } from "@/components/brand/bots";
import { ConnectorLogo } from "@/components/brand/connector-logo";
import { BOTS } from "@/components/brand/crew";
import { CallToAction, Section, type Tone, ToneCard } from "@/components/content/blocks";
import { AppTile } from "@/components/integrations/app-tile";
import { ConnectSteps } from "@/components/integrations/connect-steps";
import { JobCard } from "@/components/jobs/job-card";
import { findIntegration, INTEGRATIONS, integrationParams, integrationSeo, integrationTitle, jobsUsing } from "@/content/integrations";
import { APP_URL, LAUNCHED, START } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";

type Params = { params: Promise<{ id: string }> };

export const generateStaticParams = integrationParams;
export const instant = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const app = findIntegration((await params).id);
  return app ? pageMetadata(integrationSeo(app)) : {};
}

const TASK_LOOKS: { tone: Tone; bot: (typeof BOTS)[keyof typeof BOTS] }[] = [
  { tone: "butter", bot: BOTS.inbox },
  { tone: "lilac", bot: BOTS.researcher },
  { tone: "mint", bot: BOTS.analyst },
];

const CAPTIONS = [
  "Ask for it in chat, or put it on a routine that runs on a schedule.",
  "In Ask mode, you see it before anything is sent or changed.",
  "It keeps working on its own computer with your laptop closed.",
];

const focusRing = "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export default async function IntegrationPage({ params }: Params) {
  "use cache";
  const app = findIntegration((await params).id);
  if (!app) notFound();
  const jobs = jobsUsing(app);
  const neighbours = INTEGRATIONS.filter((other) => other.category === app.category && other.id !== app.id);

  return (
    <main className="px-4 pt-10 pb-28 sm:px-8 sm:pt-16">
      <article className="mx-auto max-w-6xl">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16">
          <div>
            <a
              href="/integrations"
              className={`inline-flex min-h-9 items-center rounded-full bg-white px-3.5 text-sm font-semibold text-ink-soft shadow-[0_0_0_1px_rgb(27_27_24/0.08)] hover:text-ink ${focusRing}`}
            >
              {app.category}
            </a>
            <h1 className="display mt-5 text-[clamp(2.6rem,6.4vw,4.75rem)] leading-[1] text-balance text-ink">{integrationTitle(app)}</h1>
            <p className="mt-5 max-w-xl text-xl leading-relaxed text-pretty text-ink-soft">
              {app.about} Connect it once, and your gofer can do the busywork there for you, within limits you set.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={APP_URL}
                className={`sticker-edge inline-flex min-h-12 items-center rounded-full bg-marker px-6 text-[17px] font-semibold text-ink transition-[rotate] duration-200 hover:-rotate-2 ${focusRing}`}
              >
                {LAUNCHED ? `Connect ${app.name}` : START}
              </a>
              <a href="/integrations" className={`inline-flex min-h-12 items-center rounded-full px-4 text-[16px] font-medium text-ink-soft hover:text-ink ${focusRing}`}>
                All integrations
              </a>
            </div>
          </div>

          <div aria-hidden="true" className="dot-grid relative flex items-center justify-center gap-6 rounded-[40px] px-6 py-16 sm:gap-10">
            <span className="sticker-edge grid size-32 -rotate-6 place-items-center rounded-[36px] bg-white sm:size-40">
              <ConnectorLogo id={app.id} className="size-16 sm:size-20" />
            </span>
            <span className="display text-5xl text-ink-mute">+</span>
            <span className="rotate-6">
              <Face bot={BOTS.gofer} size={130} state="happy" />
            </span>
          </div>
        </div>

        <Section id="tasks" title={`What your gofer can do in ${app.name}.`}>
          <ul className="grid gap-4 lg:grid-cols-3">
            {app.tasks.map((task, i) => (
              <li key={task}>
                <ToneCard tone={TASK_LOOKS[i].tone} bot={TASK_LOOKS[i].bot} title={task} className="h-full">
                  {CAPTIONS[i]}
                </ToneCard>
              </li>
            ))}
          </ul>
        </Section>

        {jobs.length > 0 && (
          <Section id="gofers" title={`Gofers that start with ${app.name}.`} lede="Ready-made gofers that already have it in their toolkit. Start one, connect the app, and it's ready to go.">
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.map((job) => (
                <li key={job.id}>
                  <JobCard job={job} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section id="connecting" title="How connecting works.">
          <ConnectSteps />
        </Section>

        {neighbours.length > 0 && (
          <Section id="more" title={`More ${app.category.toLowerCase()} apps.`}>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {neighbours.map((other) => (
                <li key={other.id}>
                  <AppTile app={other} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        <CallToAction title={`Put ${app.name} on autopilot.`} body="Your gofer works on its own computer and asks before it acts, the way you choose." />
      </article>
    </main>
  );
}
