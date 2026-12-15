import { ContentPage } from "@/components/content/content-page";
import { POSTS, postPath } from "@/content/blog";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.blog);

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default function BlogPage() {
  return (
    <ContentPage heading="The HeyGofer blog." lede="How HeyGofer works, how to run it yourself, and what we are building next.">
      <ul className="grid gap-4 lg:grid-cols-3">
        {POSTS.map((post) => (
          <li key={post.slug}>
            <a
              href={postPath(post)}
              className="flex h-full flex-col rounded-[28px] bg-white p-7 shadow-[0_0_0_1px_rgb(27_27_24/0.06)] transition-shadow hover:shadow-[0_0_0_1px_rgb(27_27_24/0.16)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <time dateTime={post.date} className="text-sm font-semibold text-ink-mute">
                {formatDate(post.date)}
              </time>
              <span className="display mt-3 text-[1.6rem] leading-[1.08] text-balance text-ink">{post.title}</span>
              <span className="mt-3 text-[15px] leading-relaxed text-ink-soft">{post.description}</span>
            </a>
          </li>
        ))}
      </ul>
    </ContentPage>
  );
}
