import { CallToAction, FaqSection, Section } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { Category, Cite, CompareTable, Disclosure, RETRIEVED, Verdict } from "@/components/compare/parts";
import { JOBS } from "@/content/jobs";
import { PLAN } from "@/content/pricing";
import { SITE } from "@/lib/site";
import { JsonLd } from "@/seo/json-ld";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";
import { faqPage, graph } from "@/seo/structured-data";

export const metadata = pageMetadata(PAGES.vsGrokBot);

const XAI_BOT = "https://x.ai/bot";
const XAI_LAUNCH = "https://x.ai/news/introducing-grok-bot";
const XAI_PRICING = "https://x.ai/pricing";

const QUESTIONS = [
  [
    "Is Grok Bot free?",
    "No. xAI's pricing page lists Grok Bot in the Premium ($30 a month), Super ($100) and Ultra ($200) plans. The Free and $8 Plus plans don't include it.",
  ],
  [
    "Can I message Grok Bot from WhatsApp or iMessage?",
    "xAI's pages describe Slack, Microsoft Teams and xAI's own desktop and iOS apps. We found no mention of WhatsApp, Telegram or iMessage there.",
  ],
  [
    "Does HeyGofer work in Slack and Microsoft Teams?",
    "Yes. You can link a gofer to Slack, Microsoft Teams, Google Chat, Discord, WhatsApp, Telegram or iMessage, and email it.",
  ],
  [
    "Which one uses my own AI account?",
    "HeyGofer. It runs on the AI provider account you connect, and the provider bills you at its own price. Grok Bot's usage comes with your xAI plan.",
  ],
  [
    "Can either of them buy things for me?",
    "Grok Bot lists spending among the actions you can require a yes for. HeyGofer holds the step that places an order on any checkout page until you confirm that purchase, in every approval mode.",
  ],
] as const;

const link = "font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2";

export default function GrokBotComparison() {
  return (
    <ContentPage
      heading="Grok Bot vs HeyGofer: price, apps and control"
      lede="Two ways to hand work to an AI helper with its own computer. One is built for teams at work, the other for one person and the chat apps they already use."
      updated={RETRIEVED}
    >
      <JsonLd data={graph(faqPage(QUESTIONS))} />
      <Verdict>
        <p>
          Grok Bot is the stronger pick for a team that works in Slack or Microsoft Teams and wants a bot in its meetings, with AI
          usage included in plans from $30 a month.
        </p>
        <p>
          HeyGofer is the stronger pick for one person who wants to text a helper from iMessage, WhatsApp or Telegram, for $
          {PLAN.price} a month on their own AI provider account.
        </p>
        <p>
          <strong>Choose Grok Bot</strong> for team work inside Slack or Teams. <strong>Choose HeyGofer</strong> for personal errands
          from the chat app you already use.
        </p>
      </Verdict>
      <Disclosure>
        We make HeyGofer, so weigh this page with that in mind. The Grok Bot facts come from xAI&apos;s public pages as we read them
        on 11 December 2026, linked where we use them. We haven&apos;t tested Grok Bot hands-on. If something here is out of date,
        email <a href={`mailto:${SITE.supportEmail}`} className={link}>{SITE.supportEmail}</a> and we&apos;ll fix it.
      </Disclosure>

      <Section id="overview" title="What each one is.">
        <div className="prose">
          <p>
            xAI launched Grok Bot in beta on 11 August 2026 as &quot;AI teammates you can give real work to&quot; (
            <Cite href={XAI_LAUNCH}>xAI launch post</Cite>). Its bots have a cloud computer, sign in to the tools a team uses, and
            work in Slack and Microsoft Teams (<Cite href={XAI_BOT}>Grok Bot page</Cite>).
          </p>
          <p>
            HeyGofer gives one person AI helpers, called gofers, with their own cloud computer. You text a gofer from the chat app
            you already use, and it signs in to sites, does the errand, and asks before it acts in the ways you choose.
          </p>
          <p>Both keep working with your laptop closed. The difference is who they are built around: a team at work, or you.</p>
        </div>
      </Section>

      <Section id="table" title="Side by side.">
        <CompareTable
          caption="Grok Bot compared with HeyGofer"
          leftName="Grok Bot"
          rightName="HeyGofer"
          rows={[
            { label: "Best for", left: "Teams that work in Slack or Microsoft Teams", right: "One person running errands from their phone" },
            {
              label: "Price",
              left: "Included in Premium ($30), Super ($100) and Ultra ($200) a month",
              right: `$${PLAN.price} a month, plus your AI provider's own charges`,
            },
            {
              label: "AI usage",
              left: "Included, with limits that grow by plan",
              right: "Billed by the AI provider you connect, at its price",
            },
            {
              label: "Where you talk to it",
              left: "Slack, Microsoft Teams, and xAI's desktop and iOS apps",
              right: "Web app, email, iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams and Google Chat",
              winner: "right",
            },
            {
              label: "Computer",
              left: "One cloud computer per person, used by all your bots",
              right: `One cloud computer per account, each bot a separate user, ${PLAN.includedHours} hours a month included`,
            },
            { label: "Meetings", left: "Joins Google Meet, Zoom and Teams calls", right: "No meeting bot", winner: "left" },
            {
              label: "AI models",
              left: "Grok models, as listed on xAI's plans",
              right: "Any provider you connect, such as OpenAI, Anthropic, Google or OpenRouter",
              winner: "right",
            },
            {
              label: "Approvals",
              left: "You choose which actions need a yes, such as sending, spending, deleting and publishing",
              right: "Three approval modes, a checkout hold in every mode, and outside text can never widen what it may do",
            },
            { label: "Teach by showing", left: "Yes", right: "Yes", winner: "tie" },
            { label: "Ready-made helpers", left: "A library of bots by job", right: `${JOBS.length} ready-made gofers`, winner: "tie" },
            { label: "For a company", left: "Team and enterprise plans", right: "Personal accounts only", winner: "left" },
          ]}
        />
      </Section>

      <Category id="chat" title="Where can you talk to it?" winner="HeyGofer for personal use, Grok Bot for workplaces">
        <p>
          HeyGofer reaches you in more places. You can text a gofer from iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams
          or Google Chat, email it, or use the web app, and every place shows the same conversation. iMessage works through Photon, so
          you don&apos;t need a Mac.
        </p>
        <p>
          Grok Bot is built for the places a team already works. xAI says bots &quot;work right in Slack and Teams, like any teammate&quot;, and you
          can message them from xAI&apos;s desktop and iOS apps (<Cite href={XAI_BOT}>Grok Bot page</Cite>,{" "}
          <Cite href={XAI_LAUNCH}>launch post</Cite>). We found no mention of WhatsApp, Telegram or iMessage.
        </p>
        <p>
          If your work happens in Slack or Teams, you can use either one there. The difference is in personal chats on your phone.
        </p>
      </Category>

      <Category id="price" title="What does it cost?" winner={`HeyGofer costs less to start`}>
        <p>
          For one person, Grok Bot starts at $30 a month on xAI&apos;s Premium plan, which also includes Grok chat, Grok Build and perks on
          X (<Cite href={XAI_PRICING}>xAI pricing</Cite>). Super ($100) and Ultra ($200) raise the usage limits to 15 and 50
          times the Plus plan.
        </p>
        <p>
          HeyGofer is ${PLAN.price} a month with {PLAN.includedHours} hours of computer time and a {PLAN.trialDays}-day free trial.
          Your AI provider bills you for model use on top, at its own price. Computer time past the included hours comes from credits,
          from ${PLAN.creditsFrom}.
        </p>
        <p>
          Grok Bot is simpler to budget because the AI usage is part of the plan. HeyGofer is cheaper if you already pay for an AI
          provider, or use your gofer lightly.
        </p>
      </Category>

      <Category id="computer" title="What does it work on?" winner="A tie">
        <p>
          Both give your helpers a cloud computer that keeps going when your laptop is off, and both let you show a helper a task once
          so it can repeat it.
        </p>
        <p>
          On Grok Bot, &quot;everyone gets their own cloud computer, and only their Bots can use it&quot; (
          <Cite href={XAI_BOT}>Grok Bot page</Cite>). On HeyGofer, each account has one computer, and each gofer on it is a separate
          user with its own browser profile. You can watch the screen or take control at any time.
        </p>
      </Category>

      <Category id="control" title="How much control do you keep?" winner="HeyGofer spells out more of its rules">
        <p>
          Grok Bot lets you choose which actions need a yes, such as sending, spending, deleting and publishing, and xAI says
          passwords, 2FA codes and payment details stay private because bots work inside sessions you sign in to (
          <Cite href={XAI_BOT}>Grok Bot page</Cite>).
        </p>
        <p>
          HeyGofer publishes the specific rules. You pick one of three approval modes. In every mode, text from emails, web pages or
          other people can never widen what a gofer may do, and the click that places an order waits for your confirmation. Saved
          logins are filled in only on their own site and never shown to the AI. The <a href="/security" className={link}>security page</a>{" "}
          has the details.
        </p>
      </Category>

      <Category id="models" title="Which AI does it run on?" winner="HeyGofer if you want to choose, Grok Bot if you would rather not">
        <p>
          HeyGofer runs on the AI provider account you connect, such as OpenAI, Anthropic, Google or OpenRouter, so you pick the model
          and see the bill.
        </p>
        <p>
          Grok Bot comes with xAI&apos;s models and usage inside the plan (<Cite href={XAI_PRICING}>xAI pricing</Cite>), so there is no
          account to connect.
        </p>
      </Category>

      <Category id="teams" title="Meetings and teams" winner="Grok Bot">
        <p>
          Grok Bot can join a Google Meet, Zoom or Teams call, listen in and follow up afterwards, and xAI sells it to teams and
          enterprises (<Cite href={XAI_BOT}>Grok Bot page</Cite>).
        </p>
        <p>HeyGofer has no meeting bot today, and accounts belong to one person.</p>
      </Category>

      <Section id="who" title="Who should choose which.">
        <div className="prose">
          <ul>
            <li>
              <strong>A team that works in Slack or Microsoft Teams</strong> should choose Grok Bot. It works in your channels, joins
              your calls and has team plans.
            </li>
            <li>
              <strong>Someone who wants a helper on iMessage, WhatsApp or Telegram</strong> should choose HeyGofer. It works in the
              personal chats you already use.
            </li>
            <li>
              <strong>Someone who already pays for an AI provider</strong> should choose HeyGofer, which runs on that account for{" "}
              {`$${PLAN.price}`} a month.
            </li>
            <li>
              <strong>Someone who already has a SuperGrok or Premium plan</strong> should try Grok Bot first, since it is already in
              the plan.
            </li>
          </ul>
          <p>
            If you would rather run everything on your own computer, see our list of <a href="/alternatives/grok-bot">Grok Bot alternatives</a>,
            which includes open-source options.
          </p>
        </div>
      </Section>

      <FaqSection id="questions" title="Questions, answered." lede="What people ask when they compare the two." items={QUESTIONS} />

      <Section id="verdict" title="The verdict.">
        <CompareTable
          caption="Category winners"
          plain
          leftName="Winner"
          rightName="Why"
          rows={[
            { label: "Where you talk to it", left: "HeyGofer", right: "Nine places, including personal chat apps" },
            { label: "Price", left: "HeyGofer", right: `$${PLAN.price} a month to start` },
            { label: "Computer", left: "Tie", right: "Both have a cloud computer and teach-by-showing" },
            { label: "Control", left: "HeyGofer", right: "Specific rules, published" },
            { label: "Meetings and teams", left: "Grok Bot", right: "Meeting bot and team plans" },
            { label: "Overall", left: "It depends on you", right: "Grok Bot for teams at work, HeyGofer for one person" },
          ]}
        />
      </Section>

      <CallToAction title={`Try HeyGofer free for ${PLAN.trialDays} days.`} body="Text your gofer an errand from the chat app you already use." />
    </ContentPage>
  );
}
