import { Face } from "@/components/brand/bots";
import { BOTS, bubbleOf, type SiteBot } from "@/components/brand/crew";
import { assistantPath, findAssistant } from "@/content/assistants";
import { type Tone, TONES } from "@/components/content/blocks";

const CARDS: { id: string; bot: SiteBot; tone: Tone }[] = [
  { id: "booking", bot: BOTS.gofer, tone: "mint" },
  { id: "form-filling", bot: BOTS.inbox, tone: "peach" },
  { id: "personal-use", bot: BOTS.researcher, tone: "lilac" },
  { id: "small-business", bot: BOTS.reviewer, tone: "sky" },
];

const focusRing = "focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-ink";

export function Errands() {
  return (
    <section aria-labelledby="errands" className="px-4 pt-10 pb-28 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 id="errands" className="display max-w-3xl text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.02] text-balance text-ink">
          What can an AI personal assistant do?
        </h2>
        <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-pretty text-ink-soft">
          A chatbot tells you how to return the shoes. A gofer opens the shop&rsquo;s site, fills in the return and sends you the label.
        </p>

        <ul className="mt-12 grid gap-4 lg:grid-cols-2">
          {CARDS.map(({ id, bot, tone }) => {
            const assistant = findAssistant(id);
            return assistant && (
              <li key={assistant.id}>
                <a
                  href={assistantPath(assistant)}
                  className={`group flex h-full flex-col justify-between gap-9 rounded-[32px] p-7 sm:p-9 ${focusRing}`}
                  style={{ background: TONES[tone] }}
                >
                  <span className="flex items-end justify-between gap-4">
                    <Face bot={bot} size={72} state="idle" className="shrink-0" />
                    <span className="flex min-w-0 flex-col items-end gap-2">
                      {assistant.asks.slice(0, 2).map((ask) => (
                        <span
                          key={ask}
                          className="rounded-[20px] rounded-br-md px-4 py-2.5 text-[15px] leading-snug text-white"
                          style={{ background: bubbleOf(bot) }}
                        >
                          {ask}
                        </span>
                      ))}
                    </span>
                  </span>
                  <span className="block">
                    <h3 className="display text-[clamp(1.5rem,2.4vw,1.95rem)] leading-[1.05] text-balance text-ink decoration-2 underline-offset-[0.14em] group-hover:underline">
                      {assistant.heading}
                    </h3>
                    <span className="mt-2.5 block max-w-[34rem] text-[15px] leading-relaxed text-pretty text-ink/70">{assistant.lede}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
