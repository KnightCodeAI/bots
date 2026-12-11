import { Face } from "@/components/brand/bots";
import { BOTS } from "@/components/brand/crew";
import { CallToAction, Section, ToneCard } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.about);

const link = "font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2 focus-visible:outline-[3px] focus-visible:outline-ink";

const CREW = Object.values(BOTS);
const TILTS = [-8, 6, -4, 9, -6, 5, -10];

export default function AboutPage() {
  return (
    <ContentPage
      page={PAGES.about}
      heading="A helper for the errands that eat your day."
      lede="HeyGofer gives you an AI helper with its own computer. You text it what you need, and it gets on with it."
    >
      <div className="relative overflow-hidden rounded-[40px] bg-marker px-6 py-12 sm:px-12 sm:py-16">
        <ul aria-label="Some of the gofers you can start from" className="flex flex-wrap items-end justify-center gap-x-6 gap-y-8 sm:gap-x-10">
          {CREW.map((bot, i) => (
            <li key={bot.name} className="flex flex-col items-center gap-3" style={{ rotate: `${TILTS[i % TILTS.length]}deg` }}>
              <Face bot={bot} size={bot === BOTS.gofer ? 104 : 76} state={bot === BOTS.gofer ? "happy" : "idle"} />
              <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-ink shadow-[0_2px_0_rgb(27_27_24/0.12)]">{bot.name}</span>
            </li>
          ))}
        </ul>
        <p className="hand mt-10 text-center text-[1.7rem] leading-tight text-ink/80">a gofer for every job</p>
      </div>

      <Section id="why" title="Why it exists.">
        <div className="grid gap-8 text-[17px] leading-relaxed text-ink-soft lg:grid-cols-2 lg:gap-16">
          <p>
            Most of a busy day goes on small errands: booking a table, chasing a reply, filling in the same form again, checking
            whether a parcel has moved. AI assistants can talk about these things, but they usually stop short of doing them.
          </p>
          <p>
            A gofer is built to finish the errand. It has its own computer in the cloud, so it can open sites, sign in, click
            through forms and keep going after you close your laptop. You talk to it from the chat app you already use, and it
            tells you when it&rsquo;s done or needs you.
          </p>
        </div>
      </Section>

      <Section id="values" title="What we care about.">
        <div className="grid gap-4 lg:grid-cols-3">
          <ToneCard tone="sky" icon="shield" title="You stay in charge">
            Your gofer asks before it acts, in the way you choose, and nothing it reads can give it more permission. The{" "}
            <a href="/security" className={link}>
              security page
            </a>{" "}
            explains how.
          </ToneCard>
          <ToneCard tone="mint" icon="receipt" title="Fair, simple pricing">
            One plan, and you bring your own AI provider account, so you pay the provider&rsquo;s price with nothing added. See{" "}
            <a href="/pricing" className={link}>
              pricing
            </a>
            .
          </ToneCard>
          <ToneCard tone="lilac" icon="lock" title="Your data stays yours">
            You can export it at any time, and we don&rsquo;t train AI models on it. See the{" "}
            <a href="/privacy" className={link}>
              privacy policy
            </a>
            .
          </ToneCard>
        </div>
      </Section>

      <Section id="who">
        <div className="grid items-center gap-10 rounded-[40px] bg-ink px-6 py-12 sm:px-12 sm:py-16 lg:grid-cols-[auto_minmax(0,1fr)]">
          <div className="relative mx-auto">
            <Face bot={BOTS.gofer} size={140} state="happy" />
            <p aria-hidden="true" className="hand absolute -right-16 -bottom-6 rotate-[-6deg] text-[1.5rem] leading-none text-marker">
              made in India
            </p>
          </div>
          <div>
            <h2 className="display text-[clamp(2rem,4.2vw,3.1rem)] leading-[1.02] text-balance text-paper">Who builds it.</h2>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-paper/70">
              HeyGofer is built and run by an independent developer based in India. There&rsquo;s no large team behind it, which
              means the person who reads your message is the person who builds the product.
            </p>
            <a
              href="/contact"
              className="mt-7 inline-flex min-h-12 items-center rounded-full bg-paper px-6 text-[16px] font-semibold text-ink transition-[rotate] duration-200 hover:-rotate-2 focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-marker"
            >
              Say hello
            </a>
          </div>
        </div>
      </Section>

      <CallToAction title="Hand off your next errand." body="Text your gofer what you need. It works on its own computer and messages you when it's done." />
    </ContentPage>
  );
}
