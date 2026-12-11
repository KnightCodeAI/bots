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
const XAI_PRICING = "https://x.ai/pricing";
const XAI_FAQ = "https://docs.x.ai/grok-bot/faq";
const XAI_SECURITY = "https://docs.x.ai/grok-bot/security";
const XAI_COMPUTER = "https://docs.x.ai/grok-bot/computer-and-apps";
const GROK_BUILD = "https://github.com/xai-org/grok-build";

const QUESTIONS = [
  [
    "Is Grok Bot free?",
    "No. xAI's pricing page lists Grok Bot in the Premium ($30 a month), Super ($100) and Ultra ($200) plans. The Free and $8 Plus plans don't include it.",
  ],
  [
    "Is HeyGofer free?",
    `The code is open source, so running it on your own server costs only the server and your AI provider. The hosted version is $${PLAN.price} a month after a ${PLAN.trialDays}-day free trial.`,
  ],
  [
    "Can I move from Grok Bot to HeyGofer?",
    "Partly. Ask your Grok Bot what it remembers about you, and paste the answer into Import in your gofer's Library. A skill kept as a folder with a SKILL.md file can be uploaded or added from GitHub. Routines, chat history and sign-ins stay in Grok Bot.",
  ],
  [
    "Does HeyGofer work in Slack and Microsoft Teams?",
    "Yes. You can link a gofer to Slack, Microsoft Teams, Google Chat, Discord, WhatsApp, Telegram or iMessage, and email it.",
  ],
  [
    "Can either of them buy things for me?",
    "Grok Bot can pay at checkout with a card saved in its Vault or a wallet such as Shop Pay, according to xAI's docs. HeyGofer doesn't keep payment cards today. On any checkout page, the step that places the order waits for your confirmation.",
  ],
] as const;

const link = "font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2";

export default function GrokBotComparison() {
  return (
    <ContentPage
      heading="Grok Bot vs HeyGofer: the open source alternative"
      lede="Both give AI helpers their own computer, memory, skills, routines and approvals. HeyGofer is open source, runs on the AI model you choose, and you can host it yourself."
      updated={RETRIEVED}
    >
      <JsonLd data={graph(faqPage(QUESTIONS))} />
      <Verdict>
        <p>
          HeyGofer does the same core job as Grok Bot: named AI helpers with a cloud computer that sign in to sites, keep notes, run
          on a schedule and ask before they act. On top of that, its code is open source, you can host it on your own server, you
          pick the AI model, and you can text it from iMessage, WhatsApp or Telegram. The hosted version is ${PLAN.price} a month.
        </p>
        <p>
          Grok Bot is ahead on meetings, paying at checkout, phone apps and rolling out to a company. It starts at $30 a month, and
          xAI chooses the model.
        </p>
        <p>
          <strong>Choose HeyGofer</strong> if you want the code, your own model or your own server. <strong>Choose Grok Bot</strong>{" "}
          if you need a meeting bot or a company-wide rollout.
        </p>
      </Verdict>
      <Disclosure>
        We make HeyGofer, so weigh this page with that in mind. The Grok Bot facts come from xAI&apos;s own pages and docs as we read
        them on 11 December 2026, linked where we use them. We haven&apos;t tested Grok Bot hands-on. If something here is out of
        date, email <a href={`mailto:${SITE.supportEmail}`} className={link}>{SITE.supportEmail}</a> and we&apos;ll fix it.
      </Disclosure>

      <Section id="table" title="Side by side.">
        <CompareTable
          caption="Grok Bot compared with HeyGofer"
          leftName="Grok Bot"
          rightName="HeyGofer"
          rows={[
            { label: "Source code", left: "Not published", right: "Open source", winner: "right" },
            {
              label: "Host it yourself",
              left: "No. It runs only on xAI's computers, in the US",
              right: "Yes, with Docker on your own server, or use our hosted version",
              winner: "right",
            },
            {
              label: "AI model",
              left: "Chosen by Grok Bot for each task, with no model picker",
              right: "Any of more than 35 providers, a Claude or ChatGPT subscription, or a model on your own computer",
              winner: "right",
            },
            {
              label: "Where you talk to it",
              left: "Its desktop and phone apps, X Chat, X, Slack and Microsoft Teams",
              right: "Web and desktop apps, email, iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams and Google Chat",
              winner: "right",
            },
            {
              label: "Price",
              left: "Included in Premium ($30), Super ($100) and Ultra ($200) a month",
              right: `Free to self-host, or $${PLAN.price} a month hosted, plus your AI provider`,
              winner: "right",
            },
            { label: "Cloud computer", left: "Yes, shared by your bots", right: "Yes, shared by your gofers", winner: "tie" },
            {
              label: "Your own computer",
              left: "Runs commands on your desktop if you allow it",
              right: "Runs commands on your PC if you allow it, and on Windows can use the screen",
              winner: "tie",
            },
            { label: "Teach by showing", left: "Yes", right: "Yes", winner: "tie" },
            { label: "Ready-made helpers", left: "A marketplace of prebuilt bots", right: `${JOBS.length} ready-made gofers`, winner: "tie" },
            { label: "Meetings", left: "Joins Google Meet, Zoom and Teams calls", right: "No meeting bot", winner: "left" },
            { label: "Paying at checkout", left: "Saved cards and wallets", right: "No saved cards; you confirm each order", winner: "left" },
            { label: "Phone apps", left: "iOS and Android", right: "None; you text it from your chat apps", winner: "left" },
            { label: "For a company", left: "Team and enterprise plans with admin controls", right: "Personal accounts", winner: "left" },
          ]}
        />
      </Section>

      <Category id="open-source" title="Is Grok Bot open source?" winner="No. HeyGofer is.">
        <p>
          xAI doesn&apos;t publish Grok Bot&apos;s source, and its docs say it runs only on computers xAI hosts (
          <Cite href={XAI_SECURITY}>Grok Bot security</Cite>). xAI has released other code: Grok Build, its coding agent, is on GitHub
          (<Cite href={GROK_BUILD}>Grok Build source</Cite>), but that is a separate product.
        </p>
        <p>
          HeyGofer&apos;s code is open source. You can read exactly how approvals, the vault and the computer work, change them, and
          run your own copy.
        </p>
      </Category>

      <Category id="self-host" title="Can you host it yourself?" winner="Only HeyGofer">
        <p>
          Asked whether Grok Bot can run on-premises or on your own image, xAI&apos;s answer is &quot;No&quot;. Its bots and their
          computers run in the United States (<Cite href={XAI_SECURITY}>Grok Bot security</Cite>).
        </p>
        <p>
          HeyGofer installs on your own server with one script. It sets up the app, the database and file storage with Docker Compose,
          and your gofers&apos; computers can run in Docker on the same machine. Your gofers, their notes and their files stay on
          hardware you control. What leaves is what you send to your AI provider, and a model on your own computer keeps that on your
          machine too.
        </p>
        <p>
          If you would rather not run a server, the hosted version is ${PLAN.price} a month with {PLAN.includedHours} hours of
          computer time.
        </p>
      </Category>

      <Category id="models" title="Can you pick the AI model?" winner="HeyGofer">
        <p>
          Grok Bot has no model picker. It chooses a model for each task, from xAI or another provider, and doesn&apos;t show which
          one it used (<Cite href={XAI_FAQ}>Grok Bot FAQ</Cite>).
        </p>
        <p>
          HeyGofer runs on the AI you connect: an API key from any of more than 35 providers, including OpenAI, Anthropic, Google, xAI
          and OpenRouter; a Claude, ChatGPT or GitHub Copilot subscription you already pay for; or a model on your own computer with
          Ollama, LM Studio, llama.cpp or vLLM, through the desktop app. Each gofer can use a different model, and you can set a separate one for work on the
          computer screen.
        </p>
      </Category>

      <Category id="chat" title="Where can you talk to it?" winner="HeyGofer for chat apps, Grok Bot for phone apps">
        <p>
          You can text a gofer from iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams or Google Chat, email it, or use the
          web or desktop app, and every place shows the same conversation. iMessage works through Photon, so you don&apos;t need a
          Mac.
        </p>
        <p>
          Grok Bot has desktop apps for macOS, Windows and Linux, phone apps for iOS and Android, X Chat, tagging @bot on X, and Team
          Bots in Slack (<Cite href={XAI_FAQ}>Grok Bot FAQ</Cite>). WhatsApp, Telegram and iMessage aren&apos;t on that list.
        </p>
      </Category>

      <Category id="price" title="What does it cost?" winner="HeyGofer">
        <p>
          Grok Bot comes with xAI&apos;s Premium plan at $30 a month and the Super ($100) and Ultra ($200) plans (
          <Cite href={XAI_PRICING}>xAI pricing</Cite>). Its usage comes from the same weekly pool as Grok Build and the Grok apps, and
          prepaid credit covers more (<Cite href={XAI_FAQ}>Grok Bot FAQ</Cite>).
        </p>
        <p>
          HeyGofer is free to run on your own server. Hosted, it is ${PLAN.price} a month with {PLAN.includedHours} hours of computer
          time and a {PLAN.trialDays}-day free trial, and more computer time comes from credits, from ${PLAN.creditsFrom}. In both
          cases your AI provider bills you for model use at its own price, or nothing for a model on your own computer.
        </p>
      </Category>

      <Category id="computer" title="What can it do on a computer?" winner="A tie">
        <p>
          Both give your helpers a cloud computer that keeps working when your laptop is off. In both, you can watch the screen, take
          over for a step only you can do, and show a helper a task once so it can save it as a skill. Both can also run commands on
          your own computer if you allow it, and send the cloud computer&apos;s web traffic through your own connection (
          <Cite href={XAI_FAQ}>Grok Bot FAQ</Cite>).
        </p>
        <p>
          On HeyGofer, each gofer is a separate user on the computer with its own browser profile, and on Windows the desktop app can
          also let a gofer see your screen and click and type on it.
        </p>
      </Category>

      <Category id="control" title="How much control do you keep?" winner="Close, and you can read HeyGofer's rules in its code">
        <p>
          Both ask before risky actions, both can have a second AI model review actions before they run, and both fill in saved logins
          without the AI seeing the password (<Cite href={XAI_SECURITY}>Grok Bot security</Cite>). Grok Bot also works with 1Password
          and, on enterprise plans, can send each model request to your own security server.
        </p>
        <p>
          HeyGofer&apos;s rules are specific. Text from emails, web pages or other people can never widen what a gofer may do. A
          routine has a written list of what it may do alone, with limits such as &quot;at most 20 a day&quot;. An approval covers one
          exact action, once. Because the code is open, you can check each of these yourself. The{" "}
          <a href="/security" className={link}>
            security page
          </a>{" "}
          has the details.
        </p>
      </Category>

      <Category id="grok-bot-only" title="What does Grok Bot do that HeyGofer doesn't?" winner="Grok Bot">
        <ul>
          <li>
            It joins Google Meet, Zoom and Teams calls, listens, and follows up afterwards (<Cite href={XAI_BOT}>Grok Bot page</Cite>).
          </li>
          <li>
            It can pay at checkout with a card saved in its Vault or a wallet such as Link or Shop Pay (
            <Cite href={XAI_COMPUTER}>Grok Bot computer and apps</Cite>).
          </li>
          <li>It has iOS and Android apps and live voice chat.</li>
          <li>It has Team Bots, admin controls and US-only data residency for companies.</li>
        </ul>
        <p>HeyGofer has none of these today. If one of them is the reason you need a helper, Grok Bot is the better choice.</p>
      </Category>

      <Section id="who" title="Who should choose which.">
        <div className="prose">
          <ul>
            <li>
              If you want the code, or your data on your own server, <strong>choose HeyGofer</strong> and host it yourself.
            </li>
            <li>
              If you want to pick the model, or use a subscription you already pay for, <strong>choose HeyGofer</strong>.
            </li>
            <li>
              If you want to text your helper from iMessage, WhatsApp or Telegram, <strong>choose HeyGofer</strong>.
            </li>
            <li>
              If your company works in Slack or Teams and needs a meeting bot and admin controls, <strong>choose Grok Bot</strong>.
            </li>
            <li>
              If you already have The X Subscription at Premium or above, <strong>try Grok Bot first</strong>, since it is in your plan.
            </li>
          </ul>
          <p>
            For other options, including open source ones you run on your own computer, see our list of{" "}
            <a href="/alternatives/grok-bot">Grok Bot alternatives</a>.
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
            { label: "Open source", left: "HeyGofer", right: "Grok Bot's code isn't published" },
            { label: "Host it yourself", left: "HeyGofer", right: "Grok Bot runs only on xAI's computers" },
            { label: "AI model", left: "HeyGofer", right: "Any provider, a subscription or a local model" },
            { label: "Chat apps", left: "HeyGofer", right: "iMessage, WhatsApp and Telegram too" },
            { label: "Price", left: "HeyGofer", right: `Free to self-host, $${PLAN.price} a month hosted` },
            { label: "Computer", left: "Tie", right: "Both have a cloud computer, takeover and teach-by-showing" },
            { label: "Meetings, payments, phone apps", left: "Grok Bot", right: "HeyGofer has none of these yet" },
            { label: "Overall", left: "HeyGofer", right: "Unless you need a meeting bot or a company rollout" },
          ]}
        />
      </Section>

      <CallToAction title={`Try HeyGofer free for ${PLAN.trialDays} days.`} body="Or host it yourself. Either way, text your gofer an errand from the chat app you already use." />
    </ContentPage>
  );
}
