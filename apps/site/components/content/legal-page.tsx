import type { ReactNode } from "react";
import { ContentPage, Prose } from "@/components/content/content-page";
import { LEGAL_UPDATED } from "@/content/legal";
import type { PageSeo } from "@/seo/pages";

export type LegalSection = { title: string; body: ReactNode };

const TABS = [
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
  ["Refunds", "/refunds"],
  ["Subprocessors", "/subprocessors"],
] as const;

const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/^\d+\.\s*/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const focusRing = "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export function LegalPage({
  page,
  heading,
  lede,
  summary,
  sections,
}: {
  page: PageSeo;
  heading: string;
  lede: string;
  summary: readonly string[];
  sections: readonly LegalSection[];
}) {
  return (
    <ContentPage heading={heading} lede={lede} updated={LEGAL_UPDATED}>
      <nav aria-label="Legal pages" className="-mt-2 mb-12">
        <ul className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
          {TABS.map(([label, href]) => (
            <li key={href}>
              <a
                href={href}
                aria-current={href === page.path ? "page" : undefined}
                className={`inline-flex min-h-10 items-center rounded-full px-4 text-[15px] font-medium text-ink-soft hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper ${focusRing}`}
              >
                <span className="whitespace-nowrap">{label}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] lg:gap-16">
        <aside className="hidden lg:block">
          <nav aria-label="On this page" className="sticky top-28">
            <p className="text-sm font-semibold text-ink">On this page</p>
            <ol className="mt-3 space-y-1 border-l border-ink/10">
              {sections.map((section) => (
                <li key={section.title}>
                  <a
                    href={`#${slug(section.title)}`}
                    className={`-ml-px block border-l border-transparent py-1 pl-4 text-[14px] leading-snug text-ink-soft hover:border-ink hover:text-ink ${focusRing}`}
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <div className="min-w-0">
          <section aria-labelledby="short-version" className="max-w-[42rem] rounded-[28px] bg-[#fff1b8] p-7 sm:p-8">
            <h2 id="short-version" className="hand text-[1.9rem] leading-none text-ink">
              The short version
            </h2>
            <ul className="mt-4 space-y-2.5 text-[16px] leading-relaxed text-ink/80">
              {summary.map((line) => (
                <li key={line} className="flex gap-3">
                  <span aria-hidden="true" className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-ink" />
                  {line}
                </li>
              ))}
            </ul>
          </section>

          <Prose>
            {sections.map((section) => (
              <section key={section.title} id={slug(section.title)}>
                <h2>{section.title}</h2>
                {section.body}
              </section>
            ))}
          </Prose>
        </div>
      </div>
    </ContentPage>
  );
}
