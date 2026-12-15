import { ContentPage } from "@/components/content/content-page";
import { DOC_GROUPS, DOCS, docPath } from "@/content/docs";
import { SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.docs);

const card =
  "flex h-full flex-col rounded-[24px] bg-white p-6 shadow-[0_0_0_1px_rgb(27_27_24/0.06)] transition-shadow hover:shadow-[0_0_0_1px_rgb(27_27_24/0.16)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export default function DocsPage() {
  return (
    <ContentPage
      heading="HeyGofer docs."
      lede={
        <>
          How your gofers work, how to set them up, and how to run HeyGofer on your own server. The same pages your gofer reads
          when you ask it how something works. They live in the{" "}
          <a href={`${SITE.github}/tree/main/docs/help`} className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
            open source repository
          </a>
          .
        </>
      }
    >
      {DOC_GROUPS.map((group) => (
        <section key={group} aria-labelledby={`group-${group}`} className="mt-14 first:mt-0">
          <h2 id={`group-${group}`} className="display border-b border-ink/10 pb-4 text-[clamp(1.6rem,3.2vw,2.3rem)] leading-[1.05] text-ink">
            {group}
          </h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DOCS.filter((doc) => doc.group === group).map((doc) => (
              <li key={doc.slug}>
                <a href={docPath(doc)} className={card}>
                  <span className="text-lg font-semibold text-ink">{doc.title}</span>
                  <span className="mt-2 text-[15px] leading-relaxed text-ink-soft">{doc.description}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </ContentPage>
  );
}
