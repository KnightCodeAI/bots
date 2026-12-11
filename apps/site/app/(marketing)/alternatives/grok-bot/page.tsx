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
  xaiBot: "https://x.ai/bot",
  rakazo: "https://rakazo.com",
  rakazoPricing: "https://rakazo.com/pricing",
  dusk: "https://dusk.bot",
  duskPricing: "https://dusk.bot/pricing",
  maus: "https://mausbot.com",
  mausPricing: "https://mausbot.com/pricing",
  openbot: "https://openbot.run",
  openbotPricing: "https://openbot.run/pricing",
};

type Option = { id: string; name: string; runs: string; price: string; code: string; bestFor: string; body: ReactNode };

const OPTIONS: Option[] = [
  {
    id: "heygofer",
    name: "HeyGofer",
    runs: "A cloud computer we host",
    price: `$${PLAN.price} a month, plus your AI provider`,
    code: "Closed source",
    bestFor: "Texting a helper from personal chat apps",
    body: (
      <>
        <p>
          HeyGofer is our product. Each account gets a cloud computer where its gofers browse, sign in and fill in forms, and you
          text them from iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams, Google Chat, email or the web app.
        </p>
        <p>
          It costs ${PLAN.price} a month with {PLAN.includedHours} hours of computer time and a {PLAN.trialDays}-day free trial, and
          it runs on the AI provider account you connect, which bills you separately. It has no meeting bot and no team plans yet.
        </p>
        <p>
          <a href="/vs/grok-bot">Read the full Grok Bot vs HeyGofer comparison</a>.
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
    bestFor: "Owning the code and running it yourself",
    body: (
      <>
        <p>
          Rakazo calls itself &quot;the open source Grok Bot alternative you actually own&quot; (<Cite href={SOURCES.rakazo}>rakazo.com</Cite>
          ). It is Apache-2.0 licensed, so you can run it on your own computer or server for free.
        </p>
        <p>
          The hosted plan is $15 a month, or $12 a month billed yearly, with a 7-day free trial, and it works with Claude, ChatGPT or
          any API key (<Cite href={SOURCES.rakazoPricing}>Rakazo pricing</Cite>). Larger plans go up to $199 a month.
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
    "Is there a free Grok Bot alternative?",
    "Yes. Rakazo, Dusk Bot, MausBot and OpenBot all have a free option on your own computer, though each has limits: work use may need a license, and bots usually stop when your computer sleeps.",
  ],
  [
    "Which Grok Bot alternatives are open source?",
    "Rakazo and MausBot publish their code under the Apache 2.0 license, according to their own sites. HeyGofer is closed source.",
  ],
  [
    "Which one can I text from WhatsApp or iMessage?",
    "HeyGofer works from iMessage, WhatsApp, Telegram and more. We didn't check every alternative's chat app support, so look at each product's docs.",
  ],
  [
    "Why look for a Grok Bot alternative at all?",
    "Grok Bot starts at $30 a month on xAI's Premium plan and is built around Slack and Microsoft Teams. If you want a lower price, your own AI provider, your own hardware or personal chat apps, an alternative may fit better.",
  ],
] as const;

const cellHead = "px-4 py-3.5 text-[15px] font-semibold text-ink";
const cell = "px-4 py-3.5 align-top text-[15px] leading-snug text-ink-soft";

export default function GrokBotAlternatives() {
  return (
    <ContentPage
      heading="Grok Bot alternatives: five AI helpers with their own computer"
      lede="Grok Bot gives teams AI helpers that work on a cloud computer. These five do similar work, at different prices, on different machines."
      updated={RETRIEVED}
    >
      <JsonLd data={graph(faqPage(QUESTIONS))} />
      <Verdict>
        <p>
          For a hosted helper you text from your personal chat apps, choose <strong>HeyGofer</strong>, at ${PLAN.price} a month on
          your own AI provider.
        </p>
        <p>
          For open-source code you can host yourself, choose <strong>Rakazo</strong> or <strong>MausBot</strong>. For a free app on your
          own computer, look at <strong>Dusk Bot</strong> or <strong>OpenBot</strong>.
        </p>
      </Verdict>
      <Disclosure>
        We make HeyGofer, so weigh this list with that in mind. Facts about the other products come from their public websites as we
        read them on 11 December 2026, linked where we use them, and we haven&apos;t tested them hands-on. Prices exclude tax. If
        something is out of date, email{" "}
        <a href={`mailto:${SITE.supportEmail}`} className="font-medium text-ink underline decoration-1 underline-offset-[0.2em]">
          {SITE.supportEmail}
        </a>{" "}
        and we&apos;ll fix it.
      </Disclosure>

      <Section id="why" title="Why people look elsewhere.">
        <div className="prose">
          <p>
            Grok Bot is included in xAI&apos;s Premium ($30), Super ($100) and Ultra ($200) monthly plans, not in the Free or Plus
            plans (<Cite href={SOURCES.xaiPricing}>xAI pricing</Cite>). Its bots work in Slack and Microsoft Teams and on a cloud
            computer xAI runs (<Cite href={SOURCES.xaiBot}>Grok Bot page</Cite>).
          </p>
          <p>
            That suits a team at work. It is a weaker fit if you want to pay less, use your own AI provider, run the bots on your own
            hardware, or text them from personal chat apps.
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
              <strong>You want it hosted and simple, and you text from your phone.</strong> HeyGofer.
            </li>
            <li>
              <strong>You want to own and host the code.</strong> Rakazo or MausBot, both Apache 2.0.
            </li>
            <li>
              <strong>You want a free app and your computer stays on.</strong> Dusk Bot, MausBot or OpenBot.
            </li>
            <li>
              <strong>You work in Slack or Microsoft Teams with a team and want a meeting bot.</strong> Grok Bot itself may be the
              right fit.
            </li>
          </ul>
        </div>
      </Section>

      <FaqSection id="questions" title="Questions, answered." lede="What people ask when they look for something other than Grok Bot." items={QUESTIONS} />

      <CallToAction title={`Try HeyGofer free for ${PLAN.trialDays} days.`} body="A hosted helper with its own computer, on the AI provider you already use." />
    </ContentPage>
  );
}
