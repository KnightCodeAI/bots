import type { ReactNode } from "react";
import { CallToAction, FaqSection, Section } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { Cite, Disclosure, RETRIEVED, Verdict } from "@/components/compare/parts";
import { PLAN } from "@/content/pricing";
import { SITE } from "@/lib/site";
import { JsonLd } from "@/seo/json-ld";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";
import { faqPage, graph } from "@/seo/structured-data";

export const metadata = pageMetadata(PAGES.altGrokBot);

const SOURCES = {
  xaiPricing: "https://x.ai/pricing",
  xaiFaq: "https://docs.x.ai/grok-bot/faq",
  xaiSecurity: "https://docs.x.ai/grok-bot/security",
  rakazo: "https://rakazo.com",
  rakazoPricing: "https://rakazo.com/pricing",
  rakazoGrok: "https://rakazo.com/grok-bot-alternative/",
  dusk: "https://dusk.bot",
  duskPricing: "https://dusk.bot/pricing",
  maus: "https://mausbot.com",
  mausPricing: "https://mausbot.com/pricing",
  openbot: "https://openbot.run",
  openbotPricing: "https://openbot.run/pricing",
};

type Option = { id: string; name: string; runs: string; price: string; code: string; bestFor: string; body: ReactNode };

const link = "font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2";

const OPTIONS: Option[] = [
  {
    id: "heygofer",
    name: "HeyGofer",
    runs: "Your own server, or our hosted cloud computer",
    price: `Free to self-host, or $${PLAN.price} a month hosted`,
    code: "Open source",
    bestFor: "Texting a helper from your chat apps, on any AI model",
    body: (
      <>
        <p>
          HeyGofer is our product, and the one we think fits most people. It does what Grok Bot does at its core: named helpers, called
          gofers, with a cloud computer where they browse, sign in and fill in forms, plus memory, skills, routines, teach-by-showing
          and approvals.
        </p>
        <p>Where it differs from the other options on this page:</p>
        <ul>
          <li>
            <strong>Personal chat apps on the hosted version.</strong> You can text a gofer from iMessage, WhatsApp, Telegram, Slack,
            Discord, Microsoft Teams or Google Chat, or email it, without running a server. Rakazo&apos;s hosted plan offers Slack and
            Microsoft Teams, and its WhatsApp, Telegram and iMessage need a server you host (
            <Cite href={SOURCES.rakazoGrok}>Rakazo&apos;s Grok Bot page</Cite>).
          </li>
          <li>
            <strong>The lowest hosted price here.</strong> ${PLAN.price} a month with {PLAN.includedHours} hours of computer time and a{" "}
            {PLAN.trialDays}-day free trial.
          </li>
          <li>
            <strong>Any AI model.</strong> More than 35 providers, a Claude, ChatGPT or GitHub Copilot subscription, or a model on your
            own computer.
          </li>
          <li>
            <strong>Open source and self-hostable.</strong> One script installs it on your server with Docker, computers included.
          </li>
        </ul>
        <p>
          It has no meeting bot, no phone app and no team plans yet.{" "}
          <a href="/vs/grok-bot" className={link}>
            Read the full Grok Bot vs HeyGofer comparison
          </a>
          .
        </p>
      </>
    ),
  },
  {
    id: "rakazo",
    name: "Rakazo",
    runs: "Your own server or computer, or hosted",
    price: "Free to self-host, or $15 a month hosted",
    code: "Open source, Apache-2.0",
    bestFor: "Self-hosting with many sandbox choices",
    body: (
      <>
        <p>
          Rakazo calls itself &quot;the open source Grok Bot alternative you actually own&quot; (<Cite href={SOURCES.rakazo}>rakazo.com</Cite>
          ). It is Apache-2.0 licensed, and its pricing page lists 14 places its bots&apos; computers can run, including Docker and your
          own computer (<Cite href={SOURCES.rakazoPricing}>Rakazo pricing</Cite>).
        </p>
        <p>
          The hosted plan is $15 a month, or $12 a month billed yearly, with a 7-day free trial, and works with Claude, ChatGPT or any
          API key. Larger plans go up to $199 a month. On the hosted plan, you chat with your bots in Slack and Microsoft Teams;
          WhatsApp, Telegram and iMessage need a self-hosted server (<Cite href={SOURCES.rakazoGrok}>Rakazo&apos;s Grok Bot page</Cite>).
        </p>
      </>
    ),
  },
  {
    id: "dusk-bot",
    name: "Dusk Bot",
    runs: "Your computer, or Dusk Cloud",
    price: "Free on your computer for personal use; cloud from $20 a month",
    code: "Source on GitHub; work use needs a license",
    bestFor: "A free app on your own computer",
    body: (
      <>
        <p>
          Dusk Bot is an app for macOS, Windows, Linux, iOS and Android that runs your helpers on the ChatGPT, Claude, Gemini or Grok
          account you already use (<Cite href={SOURCES.dusk}>dusk.bot</Cite>).
        </p>
        <p>
          The app is free for personal use on your own computer, where it stops when the computer sleeps. Plus, at $20 a month, adds a
          hosted computer so bots keep working with the laptop shut, and Pro, at $50, adds a bigger machine and a work license. Using
          it for a business needs a license (<Cite href={SOURCES.duskPricing}>Dusk Bot pricing</Cite>).
        </p>
      </>
    ),
  },
  {
    id: "mausbot",
    name: "MausBot",
    runs: "Your computer, or a cloud workspace",
    price: "Free on your computer; cloud from $15 a month",
    code: "Open source, Apache 2.0",
    bestFor: "Open source with plenty of computer hours",
    body: (
      <>
        <p>
          MausBot describes itself as &quot;the open source Grok Bot alternative&quot; and runs on your own AI account or API key (
          <Cite href={SOURCES.maus}>mausbot.com</Cite>).
        </p>
        <p>
          The app is free on your own Mac, Windows or Linux computer. Starter, at $15 a month, adds an always-on cloud workspace with
          100 computer-hours a month, and Pro, at $49, raises that to 300 (<Cite href={SOURCES.mausPricing}>MausBot pricing</Cite>).
        </p>
      </>
    ),
  },
  {
    id: "openbot",
    name: "OpenBot",
    runs: "Your computer, or a hosted server",
    price: "Free for personal use; hosted server from €30 a month",
    code: "Source available; work use needs a license",
    bestFor: "Running coding agents like Codex and Claude together",
    body: (
      <>
        <p>
          OpenBot runs Codex, Claude, Gemini, Grok and your own models in one workspace where agents hand off work to each other, and
          it is free for personal use (<Cite href={SOURCES.openbot}>openbot.run</Cite>).
        </p>
        <p>
          A hosted server starts at €30 a month, or €24 billed yearly, and using it at work needs a license from €10 a month (
          <Cite href={SOURCES.openbotPricing}>OpenBot pricing</Cite>).
        </p>
      </>
    ),
  },
];

const QUESTIONS = [
  [
    "Is there an open source Grok Bot?",
    "Not from xAI: it doesn't publish Grok Bot's source. HeyGofer, Rakazo and MausBot are open source alternatives with the same shape: AI helpers with a computer, memory, routines and approvals. Dusk Bot and OpenBot publish their source but need a license for work use.",
  ],
  [
    "Can I self-host something like Grok Bot?",
    "Not Grok Bot itself: xAI's docs say it runs only on xAI's computers. HeyGofer and Rakazo install on your own server with Docker, and Dusk Bot, MausBot and OpenBot run as apps on your own computer.",
  ],
  [
    "Which Grok Bot alternative works in WhatsApp, Telegram or iMessage?",
    "HeyGofer's hosted version works in all three, with no server to run. Rakazo supports them when you host it yourself. We didn't check every alternative's chat app support, so look at each product's docs.",
  ],
  [
    "What is the cheapest Grok Bot alternative?",
    `All five have a free way to run them. Among hosted plans, HeyGofer is $${PLAN.price} a month, Rakazo and MausBot start at $15, Dusk Bot at $20 and OpenBot at €30. Grok Bot starts at $30.`,
  ],
  [
    "Which one lets me pick the AI model?",
    "All five can run on an AI account you bring. Grok Bot is the one that doesn't: xAI picks the model for each task, and there is no model picker.",
  ],
] as const;

const cellHead = "px-4 py-3.5 text-[15px] font-semibold text-ink";
const cell = "px-4 py-3.5 align-top text-[15px] leading-snug text-ink-soft";

export default function GrokBotAlternatives() {
  return (
    <ContentPage
      heading="Grok Bot alternatives: open source, self-hosted and hosted"
      lede="Grok Bot gives AI helpers a cloud computer, but its code isn't published, it runs only on xAI's computers, and xAI picks the model. These five alternatives change one or more of those."
      updated={RETRIEVED}
    >
      <JsonLd data={graph(faqPage(QUESTIONS))} />
      <Verdict>
        <p>
          For most people, we recommend <strong>HeyGofer</strong>: open source, free to host yourself or ${PLAN.price} a month hosted,
          on any AI model, and you can text it from iMessage, WhatsApp or Telegram without running a server.
        </p>
        <p>
          <strong>Rakazo</strong> is the other open source option to host yourself. For a free app on your own computer, look at{" "}
          <strong>Dusk Bot</strong>, <strong>MausBot</strong> or <strong>OpenBot</strong>.
        </p>
      </Verdict>
      <Disclosure>
        We make HeyGofer, so weigh this list with that in mind. Facts about the other products come from their public websites as we
        read them on 11 December 2026, linked where we use them, and we haven&apos;t tested them hands-on. Prices exclude tax. If
        something is out of date, email{" "}
        <a href={`mailto:${SITE.supportEmail}`} className={link}>
          {SITE.supportEmail}
        </a>{" "}
        and we&apos;ll fix it.
      </Disclosure>

      <Section id="why" title="Why people look for a Grok Bot alternative.">
        <div className="prose">
          <p>According to xAI&apos;s own docs and pricing:</p>
          <ul>
            <li>
              Its source isn&apos;t published, and it runs only on xAI&apos;s computers, in the United States (
              <Cite href={SOURCES.xaiSecurity}>Grok Bot security</Cite>).
            </li>
            <li>
              You can&apos;t choose the model. Grok Bot picks one for each task and doesn&apos;t show which (
              <Cite href={SOURCES.xaiFaq}>Grok Bot FAQ</Cite>).
            </li>
            <li>
              You talk to it in its own apps, X, Slack and Microsoft Teams, not WhatsApp, Telegram or iMessage (
              <Cite href={SOURCES.xaiFaq}>Grok Bot FAQ</Cite>).
            </li>
            <li>
              It comes with xAI&apos;s Premium ($30), Super ($100) and Ultra ($200) monthly plans, not the Free or Plus plans (
              <Cite href={SOURCES.xaiPricing}>xAI pricing</Cite>).
            </li>
          </ul>
          <p>
            That suits a company already on X&apos;s plans. It is a weaker fit if you want the code, your own server, your own model,
            a lower price, or your personal chat apps.
          </p>
        </div>
      </Section>

      <Section id="table" title="At a glance.">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[44rem] overflow-hidden rounded-[24px] bg-white text-left shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
            <caption className="sr-only">Grok Bot alternatives compared</caption>
            <thead>
              <tr className="border-b border-ink/10 bg-paper-deep/60">
                <th scope="col" className={cellHead}>
                  Product
                </th>
                <th scope="col" className={cellHead}>
                  Runs on
                </th>
                <th scope="col" className={cellHead}>
                  Price to start
                </th>
                <th scope="col" className={cellHead}>
                  Code
                </th>
                <th scope="col" className={cellHead}>
                  Best for
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/8">
              {OPTIONS.map((option) => (
                <tr key={option.id}>
                  <th scope="row" className="px-4 py-3.5 align-top text-[15px] font-semibold text-ink">
                    <a href={`#${option.id}`} className="underline decoration-ink/20 decoration-1 underline-offset-[0.2em] hover:decoration-ink">
                      {option.name}
                    </a>
                  </th>
                  <td className={cell}>{option.runs}</td>
                  <td className={cell}>{option.price}</td>
                  <td className={cell}>{option.code}</td>
                  <td className={cell}>{option.bestFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {OPTIONS.map((option, i) => (
        <section key={option.id} aria-labelledby={option.id} className="mt-16 max-w-3xl">
          <h2 id={option.id} className="display text-[clamp(1.6rem,3.2vw,2.3rem)] leading-[1.08] text-ink">
            {i + 1}. {option.name}
          </h2>
          <p className="mt-3 inline-flex rounded-full bg-ink px-3 py-1 text-sm font-semibold text-paper">Best for: {option.bestFor}</p>
          <div className="prose mt-4">{option.body}</div>
        </section>
      ))}

      <Section id="choose" title="How to choose.">
        <div className="prose">
          <ul>
            <li>
              If you want open source code, hosted for you or on your own server, and your personal chat apps, <strong>choose HeyGofer</strong>.
            </li>
            <li>
              If you will host it yourself and want the widest choice of sandbox providers, <strong>look at Rakazo</strong>.
            </li>
            <li>
              If you want a free app and your computer stays on, <strong>look at Dusk Bot, MausBot or OpenBot</strong>.
            </li>
            <li>
              If your company works in Slack or Microsoft Teams and needs a meeting bot, <strong>Grok Bot itself</strong> may be the
              right fit.
            </li>
          </ul>
        </div>
      </Section>

      <FaqSection id="questions" title="Questions, answered." lede="What people ask when they look for something other than Grok Bot." items={QUESTIONS} />

      <CallToAction title={`Try HeyGofer free for ${PLAN.trialDays} days.`} body="Or host it yourself. Open source, on the AI provider you already use." />
    </ContentPage>
  );
}
