import type { ReactNode } from "react";
import { JsonLd } from "@/seo/json-ld";
import type { PageSeo } from "@/seo/pages";
import { breadcrumbs, graph } from "@/seo/structured-data";

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function ContentPage({
  page,
  heading,
  lede,
  updated,
  centered,
  children,
}: {
  page: PageSeo;
  heading: string;
  lede?: ReactNode;
  updated?: string;
  centered?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="px-4 pt-8 pb-28 sm:px-8 sm:pt-14">
      <JsonLd
        data={graph(
          breadcrumbs([
            { name: "Home", path: "/" },
            { name: page.name, path: page.path },
          ]),
        )}
      />
      <article className="mx-auto max-w-6xl">
        <nav aria-label="Breadcrumb">
          <ol className={`flex items-center gap-2 text-sm text-ink-mute ${centered ? "justify-center" : ""}`}>
            <li>
              <a href="/" className="rounded hover:text-ink focus-visible:outline-[3px] focus-visible:outline-ink">
                Home
              </a>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink-soft">
              {page.name}
            </li>
          </ol>
        </nav>
        <h1 className={`display mt-6 max-w-4xl text-[clamp(2.4rem,6vw,4.25rem)] leading-[1.02] text-balance text-ink ${centered ? "mx-auto text-center" : ""}`}>{heading}</h1>
        {lede && <p className={`mt-5 max-w-2xl text-lg leading-relaxed text-pretty text-ink-soft ${centered ? "mx-auto text-center" : ""}`}>{lede}</p>}
        {updated && (
          <p className={`mt-4 text-sm text-ink-mute ${centered ? "text-center" : ""}`}>
            Last updated <time dateTime={updated}>{formatDate(updated)}</time>
          </p>
        )}
        <div className="mt-12">{children}</div>
      </article>
    </main>
  );
}

export function Prose({ children }: { children: ReactNode }) {
  return <div className="prose">{children}</div>;
}
