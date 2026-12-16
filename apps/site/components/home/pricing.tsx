import { Face } from "@/components/brand/bots";
import { BOTS } from "@/components/brand/crew";
import { Wordmark } from "@/components/brand/wordmark";
import { PLAN } from "@/content/pricing";
import { APP_URL, START } from "@/lib/site";

const INCLUDED = [
  [`${PLAN.includedHours} hours`, "a month on its own computer"],
  [`${PLAN.storageGb} GB`, "for files and downloads"],
  ["Every app", "it can connect to"],
  ["Routines", "memory and group chats"],
] as const;

export function Pricing() {
  return (
    <section aria-labelledby="pricing" className="px-4 pb-28 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 id="pricing" className="display max-w-3xl text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.02] text-ink">
          One plan. ${PLAN.price} a month.
        </h2>
        <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-ink-soft">
          Try it free for {PLAN.trialDays} days. Cancel any time, and your gofer&rsquo;s history stays yours.{" "}
          <a href="/pricing" className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2 focus-visible:outline-[3px] focus-visible:outline-ink">
            Pricing details
          </a>{" "}
          or{" "}
          <a href="/self-host" className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2 focus-visible:outline-[3px] focus-visible:outline-ink">
            run it yourself, free
          </a>
          .
        </p>
        <PlanCards className="mt-12" />
      </div>
    </section>
  );
}

export function PlanCards({ className }: { className?: string }) {
  return (
    <div className={`grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] ${className ?? ""}`}>
      <PlanCard />

      <div className="grid gap-4">
        <article className="flex flex-col rounded-[32px] bg-[#e4dbff] p-7 sm:p-9">
          <Face bot={BOTS.researcher} size={64} state="idle" className="mb-6" />
          <h3 className="display text-[clamp(1.5rem,2.4vw,1.95rem)] leading-[1.05] text-ink">Bring your own AI account.</h3>
          <p className="mt-2.5 text-[15px] leading-relaxed text-ink/70">
            HeyGofer runs on your own model provider account. Your provider bills you for model use at their price; it
            never runs through us.
          </p>
        </article>
        <article className="flex flex-col rounded-[32px] bg-[#c8f0d8] p-7 sm:p-9">
          <Face bot={BOTS.analyst} size={64} state="happy" className="mb-6" />
          <h3 className="display text-[clamp(1.5rem,2.4vw,1.95rem)] leading-[1.05] text-ink">Need more? Top up.</h3>
          <p className="mt-2.5 text-[15px] leading-relaxed text-ink/70">
            Past {PLAN.includedHours} hours, computer time comes from credits, starting at ${PLAN.creditsFrom}. Set a monthly limit and your gofer stops and
            tells you before it goes over.
          </p>
        </article>
      </div>
    </div>
  );
}

export function PlanCard({ className }: { className?: string }) {
  return (
    <article className={`rounded-[32px] bg-white p-7 shadow-[0_0_0_1px_rgb(27_27_24/0.06),0_32px_64px_-32px_rgb(27_27_24/0.35)] sm:p-10 ${className ?? ""}`}>
      <div className="text-ink">
        <Wordmark className="text-xl" />
      </div>
      <p className="mt-8 flex items-baseline gap-2 text-ink">
        <span className="display text-[clamp(4.5rem,11vw,7rem)] leading-[0.85] tabular-nums">${PLAN.price}</span>
        <span className="text-lg text-ink-soft">a month</span>
      </p>
      <dl className="mt-9 grid gap-x-8 sm:grid-cols-2">
        {INCLUDED.map(([lead, rest]) => (
          <div key={lead} className="border-t border-ink/10 py-4">
            <dt className="text-[17px] font-semibold text-ink">{lead}</dt>
            <dd className="text-[15px] text-ink-soft">{rest}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
        <a
          href={APP_URL}
          className="sticker-edge inline-flex min-h-12 items-center rounded-full bg-marker px-7 text-[17px] font-semibold whitespace-nowrap text-ink transition-[rotate,scale] duration-200 hover:-rotate-2 active:scale-[0.98] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {START}
        </a>
        <span className="text-sm text-ink-mute">{PLAN.trialDays}-day free trial with {PLAN.trialHours} computer hours</span>
      </div>
    </article>
  );
}
