import { LegalPage, type LegalSection } from "@/components/content/legal-page";
import { SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.privacy);

const email = <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>;

const SUMMARY = [
  "We collect what’s needed to run your gofer: your account, what you and your bots create, and the apps you connect.",
  "Your conversations go to the AI provider you connect, under its terms.",
  "We don’t sell your data, use it for advertising, or train AI models on it.",
  "Your vault is encrypted, and you can export or delete your data at any time.",
];

const SECTIONS: LegalSection[] = [
  {
    title: "Who we are",
    body: (
      <>
        <p>
          HeyGofer (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is run by an independent developer based in India. This policy covers
          heygofer.app, the HeyGofer apps and the service they connect to. Questions about it go to {email}.
        </p>
      </>
    ),
  },
  {
    title: "What we collect",
    body: (
      <>
        <ul>
          <li>
            <strong>Your account:</strong> your name and email address, and which Google or GitHub account you sign in with,
            if you use one.
          </li>
          <li>
            <strong>What you and your bots create:</strong> chats, files, memory notes, skills, routines, pages, and the
            recordings and transcripts you send or ask a bot to make.
          </li>
          <li>
            <strong>Connections:</strong> the sign-in tokens for apps you connect, and the logins, cards and keys you save in
            your vault. Vault contents are encrypted with a separate key for each account.
          </li>
          <li>
            <strong>Your gofer&rsquo;s computer:</strong> its files, open tabs and browser sign-ins, so it can pick up where it
            left off.
          </li>
          <li>
            <strong>Billing and usage:</strong> your plan, credit balance, computer time used, and the limits you set. Card
            details for your subscription are handled by our payment provider; we don&rsquo;t store your card number.
          </li>
          <li>
            <strong>Technical data:</strong> sign-in sessions, notification settings, and logs of requests and errors that we
            use to keep the service running and secure.
          </li>
        </ul>
        <p>This website itself sets no cookies and runs no analytics or advertising trackers.</p>
      </>
    ),
  },
  {
    title: "How we use it",
    body: (
      <>
        <ul>
          <li>To run the service: let your bots do the work you ask for, remember what you told them, and reach you.</li>
          <li>To bill you, apply your spending limits and prevent abuse.</li>
          <li>To keep the service secure and fix problems.</li>
          <li>To reply when you contact us, and to tell you about important changes to the service or these terms.</li>
        </ul>
        <p>
          We don&rsquo;t sell your data, we don&rsquo;t use it for advertising, and we don&rsquo;t train AI models on it.
        </p>
      </>
    ),
  },
  {
    title: "Your AI provider and the apps you connect",
    body: (
      <>
        <p>
          Your bots run on AI provider accounts that you connect yourself, such as OpenAI, Anthropic or Google. To do their work,
          your conversations and the content your bots handle are sent to the provider you chose, and that provider&rsquo;s own
          terms and privacy policy apply. The same goes for the speech services you connect for voice, and for the apps and chat
          apps you connect (for example Gmail, Slack or Telegram): your bots read and change things there only as you allow.
        </p>
      </>
    ),
  },
  {
    title: "Services that process data for us",
    body: (
      <>
        <p>We use these providers to run HeyGofer. Each one gets only what it needs for its part of the service:</p>
        <ul>
          <li>
            <strong>Railway:</strong> hosting, the database and file storage.
          </li>
          <li>
            <strong>E2B:</strong> the cloud computers your bots work on.
          </li>
          <li>
            <strong>Cloudflare:</strong> sending and receiving your bots&rsquo; email.
          </li>
          <li>
            <strong>Composio:</strong> connections to many of the apps in the catalog.
          </li>
          <li>
            <strong>Exa:</strong> web search, when a bot looks something up.
          </li>
          <li>
            <strong>Recall.ai:</strong> joining video calls as a note-taker, only when you ask a bot to.
          </li>
          <li>
            <strong>Stripe and Plaid:</strong> the wallet and single-use cards for purchases, and linked bank accounts, only in
            the US and only if you set them up.
          </li>
          <li>
            <strong>Google and GitHub:</strong> signing in, if you choose to sign in with them.
          </li>
          <li>
            <strong>Our payment provider:</strong> taking payment for your plan and credits.
          </li>
        </ul>
        <p>
          These providers may store data outside your country, including in the United States. Where the law requires it, we
          rely on appropriate safeguards for those transfers.
        </p>
      </>
    ),
  },
  {
    title: "How long we keep it",
    body: (
      <>
        <p>
          We keep your data while your account is open, so your bots can keep their history and memory. If your plan ends, you
          can still sign in, read your history and export it. When you delete your account, we delete your data from the
          service, except where we must keep some records for longer, such as billing records required by tax law. Drafts that
          your bots prepared and you closed are deleted after 30 days.
        </p>
      </>
    ),
  },
  {
    title: "Your rights",
    body: (
      <>
        <p>
          Depending on where you live, including under India&rsquo;s Digital Personal Data Protection Act and the EU and UK
          GDPR, you can ask to see, correct, export or delete your personal data, withdraw consent, or object to how we use it.
          You can export and delete much of it yourself in the app. For anything else, email {email} from the address on your
          account and we&rsquo;ll respond within the time the law allows. You can also complain to your local data protection
          authority.
        </p>
      </>
    ),
  },
  {
    title: "Security",
    body: (
      <>
        <p>
          We protect your data with encryption, access limits and the controls described on our <a href="/security">security
          page</a>. No service can promise perfect security, but we will tell you without undue delay if a breach affects your
          data.
        </p>
      </>
    ),
  },
  {
    title: "Children",
    body: (
      <>
        <p>HeyGofer is not meant for anyone under 18, and we don&rsquo;t knowingly collect data from children.</p>
      </>
    ),
  },
  {
    title: "Changes to this policy",
    body: (
      <>
        <p>
          If we change this policy, we&rsquo;ll update the date at the top. If the change is significant, we&rsquo;ll also tell
          you by email or in the app before it takes effect.
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      page={PAGES.privacy}
      heading="Privacy policy"
      lede="What HeyGofer collects, why, who processes it on our behalf, and how you can see, export or delete it."
      summary={SUMMARY}
      sections={SECTIONS}
    />
  );
}
