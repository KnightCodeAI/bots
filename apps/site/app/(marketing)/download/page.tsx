import { BOTS } from "@/components/brand/crew";
import { CodeBlock, Section, ToneCard } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { APP_URL, SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.download);

const BUILD = `git clone --recurse-submodules ${SITE.github}.git heygofer
cd heygofer && bun install && bun run hydrate:model-data
cd apps/desktop && bun run build && bun run start`;

const link = "font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2 focus-visible:outline-[3px] focus-visible:outline-ink";

export default function DownloadPage() {
  return (
    <ContentPage
      heading="Get HeyGofer everywhere you are."
      lede="There is nothing to install to start: open the app in your browser, or text your gofer from a chat app you already use."
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <ToneCard tone="mint" bot={BOTS.gofer} title="In your browser">
          The full app runs on any computer or phone.{" "}
          <a href={APP_URL} className={link}>
            Open HeyGofer
          </a>{" "}
          and sign in.
        </ToneCard>
        <ToneCard tone="butter" bot={BOTS.inbox} title="On your phone">
          Open the app in your phone&rsquo;s browser and choose Add to Home Screen. It opens like an app and sends you notifications.
        </ToneCard>
        <ToneCard tone="sky" bot={BOTS.social} title="In your chat apps">
          Link iMessage, WhatsApp, Telegram or Slack in Settings, Chat apps, and text your gofer there like you would a friend.
        </ToneCard>
      </div>

      <Section
        id="desktop"
        title="The desktop app."
        lede="The desktop app is for when you want your gofer to work on your own computer: run commands there, see and use your screen on Windows, macOS or Linux, and reach AI models running on your machine. It asks before its first command and first look at the screen in each session."
      >
        <p className="mb-6 max-w-2xl text-[17px] leading-relaxed text-ink-soft">
          There is no signed installer yet. Until there is, build it from the{" "}
          <a href={SITE.github} className={link}>
            open source repository
          </a>{" "}
          with Git and Bun:
        </p>
        <CodeBlock label="On your computer">{BUILD}</CodeBlock>
      </Section>
    </ContentPage>
  );
}
