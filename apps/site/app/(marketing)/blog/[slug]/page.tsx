import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CallToAction } from "@/components/content/blocks";
import { findPost, POSTS, postHtml, postParams, postPath, postSeo } from "@/content/blog";
import { SITE } from "@/lib/site";
import { JsonLd } from "@/seo/json-ld";
import { pageMetadata } from "@/seo/metadata";

type Params = { params: Promise<{ slug: string }> };

export const generateStaticParams = postParams;
export const instant = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const post = findPost((await params).slug);
  return post ? pageMetadata(postSeo(post)) : {};
}

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const focusRing = "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export default async function PostPage({ params }: Params) {
  "use cache";
  const post = findPost((await params).slug);
  if (!post) notFound();
  const others = POSTS.filter((other) => other !== post);

  return (
    <main className="px-4 pt-10 pb-28 sm:px-8 sm:pt-16">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          description: post.description,
          datePublished: post.date,
          url: `${SITE.url}${postPath(post)}`,
          author: { "@type": "Organization", name: SITE.name, url: SITE.url },
          publisher: { "@type": "Organization", name: SITE.name, url: SITE.url },
        }}
      />
      <article className="mx-auto max-w-6xl">
        <a href="/blog" className={`inline-flex min-h-9 items-center rounded-full bg-white px-3.5 text-sm font-semibold text-ink-soft shadow-[0_0_0_1px_rgb(27_27_24/0.08)] hover:text-ink ${focusRing}`}>
          Blog
        </a>
        <h1 className="display mt-5 max-w-4xl text-[clamp(2.4rem,6vw,4.25rem)] leading-[1.02] text-balance text-ink">{post.title}</h1>
        <p className="mt-4 text-sm text-ink-mute">
          <time dateTime={post.date}>{formatDate(post.date)}</time>
        </p>
        <div className="prose mt-10" dangerouslySetInnerHTML={{ __html: postHtml(post) }} />

        {others.length > 0 && (
          <nav aria-label="More posts" className="mt-20 border-t border-ink/10 pt-8">
            <p className="text-sm font-semibold text-ink">More from the blog</p>
            <ul className="mt-3 grid gap-2">
              {others.map((other) => (
                <li key={other.slug}>
                  <a href={postPath(other)} className={`text-[17px] font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2 ${focusRing}`}>
                    {other.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <CallToAction title="Get your own gofer." body="Use the hosted version, or run it yourself. Same code either way." />
      </article>
    </main>
  );
}
