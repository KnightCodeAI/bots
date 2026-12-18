import type { ReactNode } from "react";
import { CallToAction, FaqSection, Section } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { HEYGOFER_LISTING, LISTINGS } from "@/content/compare/listings";
import { ALT_ENTRIES, type AltEntry, altPath, findCompetitor, vsPath } from "@/content/compare/registry";
import type { AltContent, Listing } from "@/content/compare/types";
import { PLAN } from "@/content/pricing";
import { SITE } from "@/lib/site";
import { JsonLd } from "@/seo/json-ld";
import { faqPage, graph } from "@/seo/structured-data";
import { Disclosure, linkClass, RECHECKED, SectionHeading, Verdict } from "./parts";

const cellHead = "px-4 py-3.5 text-[15px] font-semibold text-ink";
const cell = "px-4 py-3.5 align-top text-[15px] leading-snug text-ink-soft";

type Option = Listing & { id: string; vs?: string };

export function AltPage({ competitor, content }: { competitor: AltEntry; content: AltContent }) {
  const options: Option[] = [
    { id: "heygofer", ...HEYGOFER_LISTING, body: content.heygofer },
    ...competitor.picks.map((slug) => ({
      id: slug,
      ...(findCompetitor(slug) && { vs: vsPath(slug) }),
      ...LISTINGS[slug],
    })),
  ];
  return (
    <ContentPage heading={content.heading} lede={content.lede} updated={RECHECKED}>
      <JsonLd data={graph(faqPage(content.questions))} />
      <Verdict>{content.short}</Verdict>
      <Disclosure>
        We make HeyGofer, and it is first on this list, so weigh the list with that in mind. Facts about the other products come from
        their own websites, docs and code as we read them between 11 and 18 December 2026, linked where we use them, and we haven&apos;t tested
        them hands-on. Prices exclude tax. If something is out of date, email{" "}
        <a href={`mailto:${SITE.supportEmail}`} className={linkClass}>
          {SITE.supportEmail}
        </a>{" "}
        and we&apos;ll fix it.
      </Disclosure>

      <Section id="why" title={`Why people look for a ${competitor.name} alternative.`}>
        <div className="prose">{content.why}</div>
      </Section>

      {options.map((option, i) => (
        <section key={option.id} aria-labelledby={option.id} className="mt-16 max-w-3xl">
          <SectionHeading id={option.id}>
            {i + 1}. {option.name}
          </SectionHeading>
          <p className="mt-3 inline-flex rounded-full bg-ink px-3 py-1 text-sm font-semibold text-paper">Best for: {option.bestFor}</p>
          <div className="prose mt-4">
            {option.body}
            {option.vs ? (
              <p>
                <a href={option.vs} className={linkClass}>
                  {option.name} vs HeyGofer, in full
                </a>
              </p>
            ) : option.id === "heygofer" && competitor.hasVs ? (
              <p>
                <a href={vsPath(competitor.slug)} className={linkClass}>
                  {competitor.name} vs HeyGofer, in full
                </a>
              </p>
            ) : null}
          </div>
        </section>
      ))}

      <Section id="table" title="All of them at a glance.">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[48rem] overflow-hidden rounded-[24px] bg-white text-left shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
            <caption className="sr-only">{`${competitor.name} alternatives compared`}</caption>
            <thead>
              <tr className="border-b border-ink/10 bg-paper-deep/60">
                {["Product", "Best for", "Runs on", "Price to start", "Code"].map((label) => (
                  <th key={label} scope="col" className={cellHead}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/8">
              {[{ id: competitor.slug, ...LISTINGS[competitor.slug] }, ...options].map((option) => (
                <tr key={option.id}>
                  <th scope="row" className="px-4 py-3.5 align-top text-[15px] font-semibold text-ink">
                    {option.id === competitor.slug ? (
                      `${option.name} (for reference)`
                    ) : (
                      <a href={`#${option.id}`} className="underline decoration-ink/20 decoration-1 underline-offset-[0.2em] hover:decoration-ink">
                        {option.name}
                      </a>
                    )}
                  </th>
                  <td className={cell}>{option.bestFor}</td>
                  <td className={cell}>{option.runs}</td>
                  <td className={cell}>{option.price}</td>
                  <td className={cell}>{option.code}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="selection" title="How we picked these.">
        <div className="prose">
          <p>
            These {options.length} products do the same kind of job as {competitor.name}: an AI agent that remembers you, uses your apps
            and works on a schedule. Each one publishes its docs and prices. We compared them on:
          </p>
          <ul>
            <li>where the helpers run, and whether you can host it yourself</li>
            <li>whether the code is open, and whether work use needs a paid license</li>
            <li>which AI models you can use</li>
            <li>where you can talk to the helpers, including chat apps</li>
            <li>how they ask before acting</li>
            <li>the price to start, and what it includes</li>
          </ul>
          <p>
            This is a research-only comparison from each product&apos;s website, docs and code. We didn&apos;t run benchmarks, and no
            product paid to be here.
          </p>
        </div>
      </Section>

      <Section id="choose" title="How to choose.">
        <div className="prose">
          <ul>
            {content.choose.map((line: ReactNode, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      </Section>

      <FaqSection id="questions" title="Questions, answered." lede={`What people ask when they look for something other than ${competitor.name}.`} items={content.questions} />

      <Section id="more" title="More comparisons.">
        <div className="prose">
          <ul>
            {competitor.hasVs && (
              <li>
                <a href={vsPath(competitor.slug)} className={linkClass}>
                  {competitor.name} vs HeyGofer
                </a>
              </li>
            )}
            {ALT_ENTRIES.filter((other) => other !== competitor).map((other) => (
              <li key={other.slug}>
                <a href={altPath(other.slug)} className={linkClass}>
                  {other.name} alternatives
                </a>
              </li>
            ))}
            <li>
              <a href="/compare" className={linkClass}>
                All comparisons
              </a>
            </li>
          </ul>
        </div>
      </Section>

      <CallToAction title={`Try HeyGofer free for ${PLAN.trialDays} days.`} body="Or host it yourself. Open source, on the AI provider you already use." />
    </ContentPage>
  );
}
