import { CallToAction, FaqSection, Section } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { altPath, COMPETITORS, type CompetitorEntry, vsPath } from "@/content/compare/registry";
import type { VsContent } from "@/content/compare/types";
import { PLAN } from "@/content/pricing";
import { SITE } from "@/lib/site";
import { JsonLd } from "@/seo/json-ld";
import { faqPage, graph } from "@/seo/structured-data";
import { Category, CompareTable, Disclosure, linkClass, RETRIEVED, Verdict } from "./parts";

export function VsPage({ competitor, content }: { competitor: CompetitorEntry; content: VsContent }) {
  const others = COMPETITORS.filter((other) => other.slug !== competitor.slug);
  return (
    <ContentPage heading={content.heading} lede={content.lede} updated={RETRIEVED}>
      <JsonLd data={graph(faqPage(content.questions))} />
      <Verdict>{content.short}</Verdict>
      <Disclosure>
        We make HeyGofer, so weigh this page with that in mind. This is a research-only comparison. The {competitor.name} facts come
        from {content.sourcesNote} as we read them on 11 December 2026, linked where we use them, and we haven&apos;t tested{" "}
        {competitor.name} hands-on.{content.rechecked ? ` ${content.rechecked}` : ""} If something here is out of date, email{" "}
        <a href={`mailto:${SITE.supportEmail}`} className={linkClass}>
          {SITE.supportEmail}
        </a>{" "}
        and we&apos;ll fix it.
      </Disclosure>

      <Section id="why-now" title="Why compare them now.">
        <div className="prose">{content.intro}</div>
      </Section>

      <Section id="table" title="Side by side.">
        <CompareTable caption={`${competitor.name} compared with HeyGofer`} leftName={competitor.name} rightName="HeyGofer" rows={content.table} />
      </Section>

      {content.categories.map((category) => (
        <Category key={category.id} id={category.id} title={category.title} winner={category.winner} verdict={category.verdict}>
          {category.body}
        </Category>
      ))}

      <Section id="pricing" title="What each one costs.">
        <div className="prose mb-8">{content.pricing.lead}</div>
        <CompareTable caption={`${competitor.name} and HeyGofer prices`} leftName={competitor.name} rightName="HeyGofer" rows={content.pricing.rows} plain />
        <div className="prose mt-8">{content.pricing.body}</div>
      </Section>

      <Section id="who" title="Who should choose which.">
        <div className="prose">
          <ul>
            {content.who.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
          <p>{content.edge}</p>
        </div>
      </Section>

      <FaqSection id="questions" title="Questions, answered." lede="What people ask when they compare the two." items={content.questions} />

      <Section id="verdict" title="The verdict.">
        <CompareTable caption="Category winners" plain leftName="Winner" rightName="Why" rows={content.verdict} />
        <div className="prose mt-8">{content.overall}</div>
      </Section>

      <Section id="more" title="More comparisons.">
        <div className="prose">
          <ul>
            <li>
              <a href={altPath(competitor.slug)} className={linkClass}>
                {competitor.name} alternatives
              </a>
              , with every option side by side
            </li>
            {others.map((other) => (
              <li key={other.slug}>
                <a href={vsPath(other.slug)} className={linkClass}>
                  {other.name} vs HeyGofer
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

      <CallToAction
        title={`Try HeyGofer free for ${PLAN.trialDays} days.`}
        body="Or host it yourself. Either way, text your gofer an errand from the chat app you already use."
      />
    </ContentPage>
  );
}
