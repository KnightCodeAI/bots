import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DOC_GROUPS, DOCS, docHtml, docParams, docPath, docSeo, findDoc } from "@/content/docs";
import { SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";

type Params = { params: Promise<{ slug: string }> };

export const generateStaticParams = docParams;
export const instant = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const doc = findDoc((await params).slug);
  return doc ? pageMetadata(docSeo(doc)) : {};
}

const focusRing = "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export default async function DocPage({ params }: Params) {
  "use cache";
  const doc = findDoc((await params).slug);
  if (!doc) notFound();
  const index = DOCS.indexOf(doc);
  const next = DOCS[index + 1];

  return (
    <main className="px-4 pt-10 pb-28 sm:px-8 sm:pt-16">
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="Docs" className="order-last lg:order-first">
          {DOC_GROUPS.map((group) => (
            <div key={group} className="mt-6 first:mt-0">
              <p className="text-sm font-semibold text-ink">{group}</p>
              <ul className="mt-1">
                {DOCS.filter((item) => item.group === group).map((item) => (
                  <li key={item.slug}>
                    <a
                      href={docPath(item)}
                      aria-current={item === doc ? "page" : undefined}
                      className={`flex min-h-10 items-center rounded-lg px-2 text-[15px] text-ink-soft hover:text-ink aria-[current=page]:bg-paper-deep aria-[current=page]:font-medium aria-[current=page]:text-ink ${focusRing}`}
                    >
                      {item.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <article>
          <a href="/docs" className={`inline-flex min-h-9 items-center rounded-full bg-white px-3.5 text-sm font-semibold text-ink-soft shadow-[0_0_0_1px_rgb(27_27_24/0.08)] hover:text-ink ${focusRing}`}>
            {doc.group}
          </a>
          <h1 className="display mt-5 text-[clamp(2.4rem,6vw,4rem)] leading-[1.02] text-balance text-ink">{doc.title}</h1>
          <div className="prose mt-8" dangerouslySetInnerHTML={{ __html: docHtml(doc) }} />
          <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-ink/10 pt-6 text-[15px]">
            <a href={`${SITE.github}/blob/main/${doc.source}`} className={`font-medium text-ink-soft underline decoration-1 underline-offset-[0.2em] hover:text-ink ${focusRing}`}>
              Edit this page on GitHub
            </a>
            {next && (
              <a href={docPath(next)} className={`font-semibold text-ink ${focusRing}`}>
                Next: {next.title} &rarr;
              </a>
            )}
          </div>
        </article>
      </div>
    </main>
  );
}
