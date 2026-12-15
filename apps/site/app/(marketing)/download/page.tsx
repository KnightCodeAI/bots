import { BOTS } from "@/components/brand/crew";
import { Section, ToneCard } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { APP_URL, LAUNCHED, SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.download);

const RELEASES = `${SITE.github}/releases/latest`;

const INSTALLERS = [
  ["Windows", "Setup.exe for 64-bit Windows"],
  ["macOS", "Apple silicon and Intel"],
  ["Linux", ".deb package or zip, x64"],
] as const;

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
            {LAUNCHED ? "Open HeyGofer" : "Join the waitlist"}
          </a>
          {LAUNCHED ? " and sign in." : " for the hosted version, or run it yourself today."}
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
        <ul className="grid gap-4 sm:grid-cols-3">
          {INSTALLERS.map(([system, file]) => (
            <li key={system}>
              <a
                href={RELEASES}
                className="flex h-full flex-col rounded-[24px] bg-white p-6 shadow-[0_0_0_1px_rgb(27_27_24/0.06)] transition-shadow hover:shadow-[0_0_0_1px_rgb(27_27_24/0.16)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <span className="text-lg font-semibold text-ink">{system}</span>
                <span className="mt-1 text-[15px] text-ink-soft">{file}</span>
                <span className="mt-4 text-[15px] font-semibold text-ink">Download &rarr;</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-ink-soft">
          The installers are not signed yet. On Windows, SmartScreen warns the first time: choose More info, then Run anyway. On
          a Mac, right-click the app and choose Open. Each release lists its files&rsquo; checksums, and you can also{" "}
          <a href={`${SITE.github}/tree/main/apps/desktop`} className={link}>
            build it from the source
          </a>
          .
        </p>
      </Section>
    </ContentPage>
  );
}
