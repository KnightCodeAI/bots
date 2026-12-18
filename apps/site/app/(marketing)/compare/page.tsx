import { Section } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { linkClass, RETRIEVED } from "@/components/compare/parts";
import { LISTINGS } from "@/content/compare/listings";
import { ALTERNATIVES, altPath, COMPETITORS, vsPath } from "@/content/compare/registry";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.compare);

export default function ComparePage() {
  return (
    <ContentPage
      heading="HeyGofer compared"
      lede="How HeyGofer compares with other AI helpers that have their own computer, from each product's public pages. We make HeyGofer, and each page says where the other product is the better choice."
      updated={RETRIEVED}
    >
      <Section>
        <ul className="grid gap-5 sm:grid-cols-2">
          {COMPETITORS.map((competitor) => {
            const listing = LISTINGS[competitor.slug];
            return (
              <li key={competitor.slug} className="flex flex-col rounded-[28px] bg-white p-7 shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
                <h2 className="display text-[1.6rem] leading-[1.08] text-ink">{competitor.name}</h2>
                <p className="mt-1 text-sm text-ink-mute">By {competitor.maker}</p>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">Best for: {listing.bestFor}.</p>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">
                  {listing.price}. {listing.code}.
                </p>
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
                  <a href={vsPath(competitor.slug)} className={linkClass}>
                    {competitor.name} vs HeyGofer
                  </a>
                  <a href={altPath(competitor.slug)} className={linkClass}>
                    {competitor.name} alternatives
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section id="alternatives" title="Looking for an alternative?" lede="Six options for each, with prices and who they suit, including when to stay where you are.">
        <ul className="flex flex-wrap gap-x-6 gap-y-3 text-[17px]">
          {ALTERNATIVES.map((entry) => (
            <li key={entry.slug}>
              <a href={altPath(entry.slug)} className={linkClass}>
                {entry.name} alternatives
              </a>
            </li>
          ))}
        </ul>
      </Section>
    </ContentPage>
  );
}
