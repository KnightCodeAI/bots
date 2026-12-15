import { Face } from "@/components/brand/bots";
import { BOTS } from "@/components/brand/crew";
import { ConnectorLogo } from "@/components/brand/connector-logo";
import { SITE } from "@/lib/site";

const FACTS = [
  ["AGPL-3.0", "Read it, run it, change it. Every part of HeyGofer is in one public repository."],
  ["One command", "Install it on any Linux server with Docker, or deploy it to Railway in a few clicks."],
  ["Same code", "The hosted plan runs exactly what you can run yourself, so you can leave any time."],
] as const;

const focusRing = "focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-marker";

export function OpenSource() {
  return (
    <section aria-labelledby="open-source" className="px-4 pb-28 sm:px-8">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[40px] bg-ink px-6 py-14 sm:px-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <div className="max-w-2xl">
            <p className="hand text-[1.6rem] leading-none text-marker">no lock-in</p>
            <h2 id="open-source" className="display mt-3 text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.02] text-balance text-paper">
              Open source. Run it anywhere.
            </h2>
          </div>
          <Face bot={BOTS.gofer} size={96} state="happy" className="hidden sm:inline-block" />
        </div>
        <dl className="mt-10 grid gap-6 sm:grid-cols-3">
          {FACTS.map(([lead, rest]) => (
            <div key={lead} className="border-t border-paper/15 pt-5">
              <dt className="text-[17px] font-semibold text-paper">{lead}</dt>
              <dd className="mt-1.5 text-[15px] leading-relaxed text-paper/70">{rest}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-10 flex flex-wrap gap-3">
          <a href="/self-host" className={`sticker-edge inline-flex min-h-12 items-center rounded-full bg-marker px-6 text-[16px] font-semibold text-ink ${focusRing}`}>
            Host it yourself
          </a>
          <a href={SITE.github} className={`inline-flex min-h-12 items-center gap-2.5 rounded-full bg-paper px-6 text-[16px] font-semibold text-ink ${focusRing}`}>
            <ConnectorLogo id="github" className="size-5" />
            View on GitHub
          </a>
        </div>
      </div>
    </section>
  );
}
