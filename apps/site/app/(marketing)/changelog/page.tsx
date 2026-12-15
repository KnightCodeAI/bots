import { ContentPage } from "@/components/content/content-page";
import { RELEASES } from "@/content/changelog";
import { SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.changelog);

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default function ChangelogPage() {
  return (
    <ContentPage
      heading="What's new."
      lede={
        <>
          What changed in HeyGofer, newest first. Every change is a pull request in the{" "}
          <a href={`${SITE.github}/pulls?q=is%3Apr+is%3Amerged`} className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
            open source repository
          </a>
          . Running your own server? The{" "}
          <a href={`${SITE.github}/blob/main/CHANGELOG.md`} className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
            release notes
          </a>{" "}
          have the upgrade steps.
        </>
      }
    >
      <ol className="border-l border-ink/10">
        {RELEASES.map((release) => (
          <li key={release.date} className="relative pb-14 pl-8 last:pb-0 sm:pl-12">
            <span aria-hidden="true" className="absolute top-2 -left-[7px] size-3.5 rounded-full border-2 border-paper bg-marker" />
            <time dateTime={release.date} className="text-sm font-semibold text-ink-mute">
              {formatDate(release.date)}
            </time>
            <h2 className="display mt-1 text-[clamp(1.6rem,3.2vw,2.3rem)] leading-[1.05] text-ink">{release.title}</h2>
            <ul className="mt-4 max-w-2xl list-disc space-y-2 pl-5 text-[17px] leading-relaxed text-ink-soft marker:text-ink-mute">
              {release.changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </ContentPage>
  );
}
