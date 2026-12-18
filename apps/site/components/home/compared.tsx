import { linkClass } from "@/components/compare/parts";
import { HEYGOFER_LISTING as HEYGOFER, LISTINGS } from "@/content/compare/listings";
import { altPath, vsPath } from "@/content/compare/registry";
import { LAUNCHED } from "@/lib/site";

const RIVALS = [
  ["chatgpt-dots", altPath("chatgpt-dots")],
  ["grok-bot", vsPath("grok-bot")],
  ["muse", altPath("muse")],
  ["openclaw", altPath("openclaw")],
  ["rakazo", vsPath("rakazo")],
] as const;

const cell = "px-5 py-4 align-top text-[15px] leading-snug";

export function Compared() {
  return (
    <section aria-labelledby="compared" className="px-4 pb-28 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 id="compared" className="display max-w-3xl text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.02] text-balance text-ink">
          How HeyGofer compares.
        </h2>
        <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-pretty text-ink-soft">
          Several AI agents now come with their own computer. They differ on where they run, what they cost and whether you can read the code.
        </p>

        <div
          role="region"
          aria-labelledby="compared-table"
          tabIndex={0}
          className="-mx-4 mt-10 overflow-x-auto px-4 pb-1 focus-visible:outline-[3px] focus-visible:outline-ink sm:mx-0 sm:px-0"
        >
          <table className="w-full min-w-[46rem] overflow-hidden rounded-[28px] bg-white text-left shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
            <caption id="compared-table" className="sr-only">AI agents compared by where they run, price, code and who they suit</caption>
            <thead>
              <tr className="border-b border-ink/10 text-sm text-ink-mute">
                {["Agent", "Runs on", "Price", "Code", "Best for"].map((head) => (
                  <th key={head} scope="col" className="px-5 py-3.5 font-semibold">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/8">
              <tr className="bg-marker/35 font-medium text-ink">
                <th scope="row" className={`${cell} font-semibold`}>
                  {HEYGOFER.name}
                </th>
                <td className={cell}>{HEYGOFER.runs}</td>
                <td className={cell}>{HEYGOFER.price}</td>
                <td className={cell}>{HEYGOFER.code}</td>
                <td className={cell}>{HEYGOFER.bestFor}</td>
              </tr>
              {RIVALS.map(([slug, href]) => {
                const rival = LISTINGS[slug];
                return (
                  <tr key={slug} className="text-ink-soft">
                    <th scope="row" className={`${cell} whitespace-nowrap`}>
                      <a href={href} className={linkClass}>
                        {rival.name}
                      </a>
                    </th>
                    <td className={cell}>{rival.runs}</td>
                    <td className={cell}>{rival.price}</td>
                    <td className={cell}>{rival.code}</td>
                    <td className={cell}>{rival.bestFor}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-pretty text-ink-mute">
          We make HeyGofer{LAUNCHED ? "" : ", and the hosted plan is on a waitlist for now"}. The rest comes from each product&rsquo;s public pages, read in
          December 2026.{" "}
          <a href="/compare" className={linkClass}>
            See every comparison
          </a>
        </p>
      </div>
    </section>
  );
}
