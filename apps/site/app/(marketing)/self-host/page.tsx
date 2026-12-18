import { BOTS } from "@/components/brand/crew";
import { CodeBlock, FaqSection, Section, ToneCard } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { PLAN } from "@/content/pricing";
import { RAILWAY_DEPLOY, SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.selfHost);


const INSTALL = `curl -fsSL https://raw.githubusercontent.com/KnightCodeAI/heygofer/main/infra/install.sh | sh -s -- \\
  --origin https://gofer.example.com --owner you@example.com`;

const link = "font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2 focus-visible:outline-[3px] focus-visible:outline-ink";
const button =
  "inline-flex min-h-12 items-center rounded-full px-6 text-[16px] font-semibold focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

const FAQ = [
  [
    "Is it the same HeyGofer as the hosted one?",
    "Yes. The hosted service runs the same code from the same repository. Self-hosted, you hold the keys: your AI provider accounts, and if you want them, a mail service, chat apps and connected apps.",
  ],
  [
    "What does it cost?",
    `The software is free. You pay for your server, your AI provider's model use and, if you use them, E2B computers. The hosted plan is $${PLAN.price} a month if you would rather not run a server.`,
  ],
  [
    "Which chat apps work self-hosted?",
    "Telegram and Slack are tested end to end on a self-hosted server. Discord, WhatsApp, Microsoft Teams and Google Chat have their settings in the .env file, but we have not checked them end to end yet.",
  ],
  [
    "Who can sign up on my server?",
    "Only you, to start: sign-ups are closed to everyone but the owner's address. You sign in with a code, which goes to the server's log until you set up a mail service, then add a passkey.",
  ],
  [
    "What does the license allow?",
    "HeyGofer is under the GNU AGPL, version 3. You may run it, change it and share it. If you run a changed copy as a service for other people, you must offer them its source.",
  ],
] as const;

export default function SelfHostPage() {
  return (
    <ContentPage
      heading="A self-hosted AI assistant, on your own server"
      lede="HeyGofer is open source. Install it on any Linux server with Docker, or deploy it to Railway in a few clicks. Your gofers, your data and your keys stay with you."
    >
      <div className="flex flex-wrap gap-3">
        <a href="#install" className={`${button} sticker-edge bg-marker text-ink`}>
          Install it
        </a>
        <a href={RAILWAY_DEPLOY} className={`${button} bg-white text-ink shadow-[0_0_0_1px_rgb(27_27_24/0.1)]`}>
          Deploy on Railway
        </a>
        <a href={SITE.github} className={`${button} text-ink-soft hover:text-ink`}>
          Read the code on GitHub
        </a>
      </div>

      <Section id="what" title="Everything the hosted version does.">
        <div className="grid gap-4 lg:grid-cols-3">
          <ToneCard tone="mint" art="computer" title="Computers for your gofers">
            Each account gets its own computer. Run them as Docker containers on the same server (amd64), or on E2B with an API key,
            which is how the Railway template runs them.
          </ToneCard>
          <ToneCard tone="sky" art="key" title="Your keys, your bill">
            Gofers run on your own AI provider accounts, as they do on the hosted service. Nothing is marked up, because nothing passes
            through us.
          </ToneCard>
          <ToneCard tone="lilac" art="padlock" title="Your data on your disk">
            Postgres and the file bucket run beside the app. Every account&rsquo;s files and secrets are encrypted with a key that
            stays in your settings file.
          </ToneCard>
        </div>
      </Section>

      <Section
        id="install"
        title="Install it with one command."
        lede="On a Linux server with Docker installed. It needs no clone: it downloads the compose files, writes a settings file with random secrets, pulls the published images and starts everything."
      >
        <CodeBlock label="On your server">{INSTALL}</CodeBlock>
        <ol className="mt-8 grid gap-4 text-[16px] leading-relaxed text-ink-soft sm:grid-cols-3">
          <li className="rounded-[24px] bg-white p-6 shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
            <span className="block font-semibold text-ink">1. Put it behind TLS</span>
            The app listens on 127.0.0.1:8080. Point a domain at the server and put a proxy such as Caddy in front.
          </li>
          <li className="rounded-[24px] bg-white p-6 shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
            <span className="block font-semibold text-ink">2. Sign in as the owner</span>
            Enter your address and get a code. Until mail is set up, the code is in the server&rsquo;s log.
          </li>
          <li className="rounded-[24px] bg-white p-6 shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
            <span className="block font-semibold text-ink">3. Turn on what you need</span>
            Every setting lives in one .env file, grouped by area. Leave one empty and its feature stays off.
          </li>
        </ol>
        <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-ink-soft">
          Upgrades are the same command again; it keeps your settings. The{" "}
          <a href="/docs/self-host" className={link}>
            self-hosting guide
          </a>{" "}
          covers computers, backups and restores.
        </p>
      </Section>

      <Section
        id="railway"
        title="Or deploy it to Railway."
        lede="The Railway template sets up Postgres, a bucket, the app and the worker, with sign-ups closed to everyone but you. Computers run on E2B there, since Railway has no Docker socket."
      >
        <a href={RAILWAY_DEPLOY} className={`${button} bg-ink text-paper`}>
          Deploy on Railway
        </a>
      </Section>

      <FaqSection id="questions" title="Self-hosting questions." lede="Anything else is in the docs, or ask us." items={FAQ} bot={BOTS.reviewer} />
    </ContentPage>
  );
}
