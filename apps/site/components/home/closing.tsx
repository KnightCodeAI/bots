import { Face } from "@/components/brand/bots";
import { BOTS } from "@/components/brand/crew";
import { APP_URL, START } from "@/lib/site";

const CREW = [BOTS.inbox, BOTS.reviewer, BOTS.gofer, BOTS.designer, BOTS.researcher];

export function Closing() {
  return (
    <section aria-labelledby="closing" className="px-4 pb-16 sm:px-8">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[40px] bg-ink px-6 py-16 text-center sm:px-12 sm:py-20">
        <div aria-hidden="true" className="flex items-end justify-center gap-[clamp(0.25rem,2vw,1.25rem)]">
          {CREW.map((bot, i) => (
            <Face key={bot.name} bot={bot} size={i === 2 ? 92 : 64} state={i === 2 ? "happy" : "idle"} />
          ))}
        </div>
        <h2 id="closing" className="display mx-auto mt-8 max-w-2xl text-[clamp(2.2rem,6vw,4.2rem)] leading-[1.02] text-paper">
          Hand off your next errand.
        </h2>
        <p className="mx-auto mt-4 max-w-md text-[17px] leading-relaxed text-paper/70">
          Text your gofer what you need. It works on its own computer and messages you when it&rsquo;s done.
        </p>
        <a
          href={APP_URL}
          className="sticker-edge mt-9 inline-flex min-h-12 items-center rounded-full bg-marker px-7 text-[17px] font-semibold text-ink transition-[rotate,scale] duration-200 hover:-rotate-2 active:scale-[0.98] focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-marker"
        >
          {START}
        </a>
      </div>
    </section>
  );
}
