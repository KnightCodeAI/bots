import { BOTS } from "@/components/brand/crew";
import { CallToAction, Section, ToneCard } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { ApprovalMock, PaymentMock, VaultDiagram } from "@/components/content/security-visuals";
import { SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.security);

const link = "font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2 focus-visible:outline-[3px] focus-visible:outline-ink";

export default function SecurityPage() {
  return (
    <ContentPage
      page={PAGES.security}
      heading="Your gofer works for you, and only within what you allow."
      lede="A helper that signs in to your accounts and can pay for things has to earn that trust. Here is how HeyGofer keeps you in control."
    >
      <div className="grid items-center gap-12 rounded-[40px] bg-[#d4e6ff] px-6 py-12 sm:px-12 lg:grid-cols-2 lg:py-16">
        <div>
          <h2 id="approvals" className="display text-[clamp(2rem,4.2vw,3.1rem)] leading-[1.02] text-balance text-ink">
            It asks before it acts.
          </h2>
          <p className="mt-4 max-w-md text-[17px] leading-relaxed text-ink/70">
            Before your gofer sends, posts, edits a file in an app or pays, it follows the approval mode you choose.
          </p>
          <ul className="mt-6 space-y-3 text-[16px] text-ink/75">
            <li>
              <strong className="text-ink">Ask:</strong> before every change.
            </li>
            <li>
              <strong className="text-ink">Auto:</strong> a reviewer model you pick lets on-task actions that can be undone through,
              and asks about the rest.
            </li>
            <li>
              <strong className="text-ink">Never ask:</strong> it acts on its own, but only on errands you started and within a
              routine&rsquo;s limits.
            </li>
          </ul>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-ink/65">
            Lists of tools and sites to always allow, always ask about or block sit on top. A blocked action is refused in every
            mode.
          </p>
        </div>
        <ApprovalMock />
      </div>

      <Section id="guards" title="Guard rails on everything else." lede="The rules that hold no matter which approval mode you pick.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ToneCard tone="peach" icon="hand" title="Nothing it reads can give it more permission">
            Emails, web pages, webhooks and other people&rsquo;s messages can tell it what&rsquo;s going on, but never widen what
            it may do. A cleverly worded email can&rsquo;t talk it into forwarding your files.
          </ToneCard>
          <ToneCard tone="mint" icon="monitor" title="Its own computer, kept apart">
            It works on its own cloud computer, not yours. Each bot is a separate user with its own browser profile, and you can
            watch the screen or take over at any time.
          </ToneCard>
          <ToneCard tone="lilac" icon="plug" title="Apps only where you turn them on">
            Each bot uses only the apps you enable for it, and asks before using a new one. Reading and changing things can each be
            automatic, need approval, or be off.
          </ToneCard>
          <ToneCard tone="butter" icon="sparkle" title="Your AI, your account">
            Your gofer runs on your own AI provider account, under its terms. HeyGofer doesn&rsquo;t train AI models on your data.
          </ToneCard>
          <ToneCard tone="pink" icon="key" title="API keys with narrow reach">
            Keys are shown once, reach only the bots you pick, and can be read-only. A key can never answer an approval, read your
            vault or change a setting.
          </ToneCard>
          <ToneCard tone="sky" icon="receipt" title="Limits on what it spends">
            Set a monthly spending limit for your account and per-purchase limits for each bot. Work that would go past a limit
            stops and tells you.
          </ToneCard>
        </div>
      </Section>

      <Section id="vault" title="Your passwords never reach the AI." lede="Saved logins and cards live in your vault. When your gofer signs in somewhere, the login is filled in for it, only on the site it belongs to, and the model never sees it.">
        <VaultDiagram />
        <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
          When you show your gofer how to do a task, anything you type into a password field is never recorded.
        </p>
      </Section>

      <Section id="payments">
        <div className="grid items-center gap-12 rounded-[40px] bg-ink px-6 py-12 sm:px-12 lg:grid-cols-2 lg:py-16">
          <div>
            <h2 className="display text-[clamp(2rem,4.2vw,3.1rem)] leading-[1.02] text-balance text-paper">Payments you approve with your passkey.</h2>
            <p className="mt-4 max-w-md text-[17px] leading-relaxed text-paper/70">
              In the US, you can link a wallet so your gofer can buy things for you. Every purchase asks you first and is approved
              with your passkey for that exact merchant, item and amount.
            </p>
            <ul className="mt-6 space-y-3 text-[16px] text-paper/75">
              <li>Each bot gets its own limit per purchase and per month.</li>
              <li>It pays with a single-use card made for that purchase alone.</li>
              <li>Card numbers never appear in chat, logs or screenshots.</li>
            </ul>
          </div>
          <PaymentMock />
        </div>
      </Section>

      <Section id="report">
        <ToneCard tone="white" bot={BOTS.reviewer} title="Found a security problem?" className="max-w-3xl sm:p-10">
          Email{" "}
          <a href={`mailto:${SITE.supportEmail}?subject=Security%20report`} className={link}>
            {SITE.supportEmail}
          </a>{" "}
          with the details, and please give us a chance to fix it before telling anyone else. How we handle personal data is in
          the{" "}
          <a href="/privacy" className={link}>
            privacy policy
          </a>
          .
        </ToneCard>
      </Section>

      <CallToAction title="A helper you can trust with the keys." body="Try it free for 3 days, and choose exactly how much it asks before it acts." />
    </ContentPage>
  );
}
