import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Face } from "@/components/brand/bots";
import { AppLogo } from "@/components/brand/chat-app-logos";
import { BOTS, bubbleOf } from "@/components/brand/crew";
import { CallToAction, FaqSection, Section, type Tone, ToneCard, TONES } from "@/components/content/blocks";
import { JobCard } from "@/components/jobs/job-card";
import { assistantParams, assistantPath, ASSISTANTS, assistantSeo, findAssistant } from "@/content/assistants";
import { JOBS } from "@/content/jobs";
import { APP_URL, START } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";

type Params = { params: Promise<{ id: string }> };

export const generateStaticParams = assistantParams;
export const instant = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const assistant = findAssistant((await params).id);
  return assistant ? pageMetadata(assistantSeo(assistant)) : {};
}

const POINT_LOOKS: { tone: Tone; bot: (typeof BOTS)[keyof typeof BOTS] }[] = [
  { tone: "butter", bot: BOTS.inbox },
  { tone: "lilac", bot: BOTS.researcher },
  { tone: "mint", bot: BOTS.analyst },
];

const STEP_TONES: Tone[] = ["sky", "peach", "pink"];

const focusRing = "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export default async function AssistantPage({ params }: Params) {
  "use cache";
  const assistant = findAssistant((await params).id);
  if (!assistant) notFound();
  const jobs = JOBS.filter((job) => assistant.jobs.includes(job.id));

  return (
    <main className="px-4 pt-10 pb-28 sm:px-8 sm:pt-16">
      <article className="mx-auto max-w-6xl">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16">
          <div>
            <h1 className="display text-[clamp(2.4rem,5.4vw,4rem)] leading-[1.02] text-balance text-ink">{assistant.heading}</h1>
            <p className="mt-5 max-w-xl text-xl leading-relaxed text-pretty text-ink-soft">{assistant.lede}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={APP_URL}
                className={`sticker-edge inline-flex min-h-12 items-center rounded-full bg-marker px-6 text-[17px] font-semibold text-ink transition-[rotate] duration-200 hover:-rotate-2 ${focusRing}`}
              >
                {START}
              </a>
              <a href="/self-host" className={`inline-flex min-h-12 items-center rounded-full px-4 text-[16px] font-medium text-ink-soft hover:text-ink ${focusRing}`}>
                Run it on your server
              </a>
            </div>
          </div>

          <div className="rounded-[40px] px-6 py-10 sm:px-10" style={{ background: TONES.mint }}>
            <div className="flex items-center justify-center gap-5">
              <Face bot={BOTS.gofer} size={116} state="happy" />
              {assistant.logo && (
                <span className="sticker-edge grid size-20 rotate-6 place-items-center rounded-[28%] bg-white">
                  <AppLogo name={assistant.logo} className="size-[58%]" />
                </span>
              )}
            </div>
            <p className="hand mt-6 text-center text-[1.45rem] leading-none text-ink/70">try texting</p>
            <div className="mt-4 flex flex-col items-end gap-2">
              {assistant.asks.map((line) => (
                <p key={line} className="max-w-[88%] rounded-[20px] rounded-br-md px-4 py-2.5 text-[15px] leading-snug text-white" style={{ background: bubbleOf(BOTS.gofer) }}>
                  {line}
                </p>
              ))}
            </div>
          </div>
        </div>

        <Section id="what" title="What you get.">
          <ul className="grid gap-4 lg:grid-cols-3">
            {assistant.points.map((point, i) => (
              <li key={point.title}>
                <ToneCard tone={POINT_LOOKS[i].tone} bot={POINT_LOOKS[i].bot} title={point.title} className="h-full">
                  {point.body}
                </ToneCard>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="how" title={`${assistant.stepsTitle}.`}>
          <ol className="grid gap-4 lg:grid-cols-3">
            {assistant.steps.map((step, i) => (
              <li key={step.title} className="relative rounded-[32px] p-7 sm:p-8" style={{ background: TONES[STEP_TONES[i]] }}>
                <span className="display text-5xl leading-none text-ink/20">{i + 1}</span>
                <h3 className="display mt-4 text-[clamp(1.35rem,2.1vw,1.7rem)] leading-[1.08] text-ink">{step.title}</h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-pretty text-ink/70">{step.body}</p>
              </li>
            ))}
          </ol>
        </Section>

        <FaqSection id="questions" title="Good questions." lede="Limits included. Ask us anything else." items={assistant.questions} bot={BOTS.reviewer} />

        <Section id="gofers" title="Start from a ready-made gofer." lede="Each one comes with its instructions and apps set up. Change anything you like.">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <li key={job.id}>
                <JobCard job={job} />
              </li>
            ))}
          </ul>
        </Section>

        <Section id="more" title="More it can do.">
          <ul className="flex flex-wrap gap-2">
            {ASSISTANTS.filter((other) => other !== assistant).map((other) => (
              <li key={other.id}>
                <a
                  href={assistantPath(other)}
                  className={`inline-flex min-h-10 items-center rounded-full bg-white px-4 text-[15px] font-medium text-ink-soft shadow-[0_0_0_1px_rgb(27_27_24/0.08)] hover:text-ink ${focusRing}`}
                >
                  {other.heading}
                </a>
              </li>
            ))}
          </ul>
        </Section>

        <CallToAction title="Text it your first errand." body="It works on its own computer and asks before it acts, the way you choose." />
      </article>
    </main>
  );
}
