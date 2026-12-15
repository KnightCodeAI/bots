import { Cite } from "@/components/compare/parts";
import { PLAN } from "@/content/pricing";
import { SOURCES } from "./sources";
import type { AltContent, VsContent } from "./types";

export const VS: VsContent = {
  heading: "Dusk Bot vs HeyGofer: chat apps, license and cloud",
  lede: "Both give you a team of AI helpers, each with its own computer and memory. Dusk Bot is a free app for personal use on your own computer. HeyGofer is open source, hosted for less, and works in your chat apps.",
  sourcesNote: "Dusk Bot's website, docs and pricing",
  short: (
    <p>
      HeyGofer wins if your helpers should run while your laptop is off, for work or in your chat apps: ${PLAN.price} a month hosted,
      no work license, and iMessage, WhatsApp and Telegram. Dusk Bot wins as a free app for personal use on your own computer. Choose
      Dusk Bot to start free on your laptop. Choose HeyGofer for an always-on helper.
    </p>
  ),
  intro: (
    <>
      <p>
        Dusk Bot calls itself &quot;the free Grok bot alternative that runs on your own models&quot;, and it is free with every feature
        on your own computer (<Cite href={SOURCES.dusk}>dusk.bot</Cite>). HeyGofer is the open source alternative built around a cloud
        computer and the chat apps you already use.
      </p>
      <p>
        The trade-off is where your helpers live. On your laptop, Dusk Bot is free and your data stays on your disk, but bots stop when
        the computer sleeps. In the cloud, both keep working, and the prices and licenses differ.
      </p>
      <p>Below we compare where you talk to your helpers, licenses for work, the computer, AI models and approvals, then price.</p>
    </>
  ),
  table: [
    { label: "Best for", left: "A free personal app on your own computer", right: "An always-on helper you text from your chat apps" },
    { label: "Code", left: "Source available, PolyForm Noncommercial", right: "Open source, AGPL-3.0", winner: "right" },
    { label: "Work use", left: "Needs a paid license", right: "No separate license", winner: "right" },
    { label: "Free option", left: "The full app on your own computer", right: "Self-host on your own server", winner: "left" },
    {
      label: "Where you talk to it",
      left: "Its desktop app, its phone app, and voice",
      right: "Web and desktop apps, email, iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams and Google Chat",
      winner: "right",
    },
    { label: "Always-on cloud", left: "From $20 a month", right: `$${PLAN.price} a month`, winner: "right" },
    { label: "AI models", left: "Your subscriptions, API keys, local models, plus free models", right: "Your subscriptions, API keys or local models", winner: "left" },
    { label: "Computer", left: "A desktop per bot; can use your own screen", right: "A cloud computer; on Windows can use your own screen", winner: "tie" },
    { label: "Voice calls", left: "Yes", right: "Voice notes, no calls", winner: "left" },
    { label: "Our verdict", left: "Better free on your laptop", right: "Better always on, for work, or in chat apps" },
  ],
  categories: [
    {
      id: "chat",
      title: "Where can you talk to your helpers?",
      winner: "HeyGofer",
      body: (
        <>
          <p>
            HeyGofer wins because it works in the chat apps you already use. You can text a gofer from iMessage, WhatsApp, Telegram,
            Slack, Discord, Microsoft Teams or Google Chat, email it, or use the web or desktop app, and every place shows the same
            conversation.
          </p>
          <p>
            Dusk Bot has its own desktop app, an iPhone app and an Android app you install from its site, and you can talk to bots by
            voice or call them (<Cite href={SOURCES.duskPhone}>Dusk Bot phone app</Cite>,{" "}
            <Cite href={SOURCES.duskBots}>Dusk Bot bots and chats</Cite>). Its docs describe Slack and WhatsApp as apps a bot can work in,
            not as places to chat with it.
          </p>
          <p>Paired with your own computer, Dusk Bot&apos;s phone app works only while that computer is on and running the app.</p>
        </>
      ),
      verdict: "HeyGofer, if you want to text your helper from your usual chat apps.",
    },
    {
      id: "license",
      title: "Can you use it for work?",
      winner: "HeyGofer",
      body: (
        <>
          <p>
            HeyGofer wins because its code is open source and its ${PLAN.price} plan has no separate work license.
          </p>
          <p>
            Dusk Bot is a fork of OpenMausBot, and its code is public under the PolyForm Noncommercial license: free for personal and
            other noncommercial use, while work use needs a separate license (<Cite href={SOURCES.duskFaq}>Dusk Bot FAQ</Cite>). A work
            license is $12 a month on its own, comes with the $50 Pro plan, and a team license is $30 a month for two seats (
            <Cite href={SOURCES.duskPricing}>Dusk Bot pricing</Cite>).
          </p>
          <p>For personal use, Dusk Bot&apos;s license costs you nothing.</p>
        </>
      ),
      verdict: "HeyGofer for work, a tie for personal use.",
    },
    {
      id: "computer",
      title: "Where do the helpers work?",
      winner: "A tie",
      body: (
        <>
          <p>
            Neither wins outright, because each fits a different setup. Dusk Bot runs on your own computer for free, keeps bots, chats and
            files on your disk, and gives each bot its own desktop. On a Mac or Windows PC, you can also point a bot at your own screen (
            <Cite href={SOURCES.duskComputer}>Dusk Bot computer</Cite>). Bots stop when the computer sleeps.
          </p>
          <p>
            HeyGofer runs on a cloud computer that keeps working with your laptop shut, where each gofer is a separate user with its own
            browser profile. Its desktop app can let a gofer run commands on your PC, and on Windows see your screen and click and type.
          </p>
          <p>Both let you watch the screen and take over for a sign-in or a code, and both can run on your own server.</p>
        </>
      ),
      verdict: "Dusk Bot on your laptop, HeyGofer in the cloud.",
    },
    {
      id: "models",
      title: "Which AI models can you use?",
      winner: "Dusk Bot",
      body: (
        <>
          <p>
            Dusk Bot wins narrowly because its app and cloud come with free models, so you can start with no AI account at all (
            <Cite href={SOURCES.duskFaq}>Dusk Bot FAQ</Cite>). Beyond those, it uses your Claude, ChatGPT, Gemini or Grok plan, an API key
            or a model you run yourself, and each bot can use a different one.
          </p>
          <p>
            HeyGofer runs on the AI you connect: more than 35 providers, a Claude, ChatGPT or GitHub Copilot subscription, or a model on
            your own computer through the desktop app. It includes no free model, so you need one of those to start.
          </p>
        </>
      ),
      verdict: "Dusk Bot, for starting with no AI account.",
    },
    {
      id: "control",
      title: "How do approvals work?",
      winner: "Close",
      body: (
        <>
          <p>
            Both ask before risky actions and let you choose how much each helper may do alone. Dusk Bot has four levels per bot, from
            asking for approval to full access, and a separate rule for sending in your name: ask every time, or allow a daily amount (
            <Cite href={SOURCES.duskComputer}>Dusk Bot computer</Cite>).
          </p>
          <p>
            HeyGofer has three modes and adds rules you can check in its code: text from emails, web pages or other people can never widen
            what a gofer may do, a routine has a written list of what it may do alone, and an approval covers one exact action once.
          </p>
        </>
      ),
      verdict: "Close. Dusk Bot has finer levels per bot, HeyGofer guards against outside text.",
    },
  ],
  pricing: {
    lead: (
      <p>
        On your own computer, Dusk Bot is free for personal use. For helpers that keep working with your laptop off, Dusk Cloud starts
        at $20 a month and HeyGofer at ${PLAN.price}.
      </p>
    ),
    rows: [
      { label: "Free", left: "The full app on your computer, personal use", right: "Self-host on your own server" },
      { label: "Always-on cloud", left: "Plus, $20 a month: 2 vCPU, 4 GB memory", right: `$${PLAN.price} a month, ${PLAN.includedHours} computer hours` },
      { label: "Bigger plan", left: "Pro, $50 a month, with a work license", right: `More computer time from credits, from $${PLAN.creditsFrom}` },
      { label: "Work license", left: "$12 a month, or in Pro", right: "Not needed" },
      { label: "Free trial", left: "3 days", right: `${PLAN.trialDays} days` },
    ],
    body: (
      <>
        <p>
          Dusk Cloud includes free AI models, and its own-server option is free apart from the server (
          <Cite href={SOURCES.duskServer}>Dusk Bot own server</Cite>). With both products, your own AI plan or key is billed by your
          provider.
        </p>
        <p>
          <strong>Dusk Bot is cheaper for personal use on your laptop. HeyGofer is cheaper in the cloud and for work.</strong>
        </p>
      </>
    ),
  },
  who: [
    <>
      <strong>You want to try AI helpers for free, for personal use, on your own computer.</strong> Choose Dusk Bot.
    </>,
    <>
      <strong>You want to text your helper from iMessage, WhatsApp or Telegram.</strong> Choose HeyGofer.
    </>,
    <>
      <strong>You want helpers that keep working with your laptop shut.</strong> Choose HeyGofer, at ${PLAN.price} a month.
    </>,
    <>
      <strong>You will use it for work.</strong> Choose HeyGofer, which needs no separate work license.
    </>,
  ],
  edge: "If you want a phone app and voice calls with your bots, Dusk Bot and Rakazo both have them, and HeyGofer doesn't yet.",
  questions: [
    [
      "Is HeyGofer better than Dusk Bot?",
      "For an always-on helper, work use, or texting from your chat apps, yes. For a free app for personal use on your own computer, Dusk Bot is the better start.",
    ],
    [
      "Is Dusk Bot open source?",
      "Its code is public, under the PolyForm Noncommercial license. That allows personal and other noncommercial use; work use needs a paid license. HeyGofer is open source.",
    ],
    [
      "Can I move from Dusk Bot to HeyGofer?",
      "Partly. Dusk Bot keeps memory as plain files you can read, so you can paste the notes into Import in your gofer's Library. Chats, routines and sign-ins don't move over.",
    ],
    ["Can I use Dusk Bot and HeyGofer together?", "Yes. They don't share data, so you could keep Dusk Bot on your laptop and a gofer in the cloud for errands from your phone."],
    ["Does HeyGofer have free AI models like Dusk Bot?", "No. HeyGofer runs on an AI account you connect, a subscription you already pay for, or a model on your own computer."],
  ],
  verdict: [
    { label: "Chat apps", left: "HeyGofer", right: "iMessage, WhatsApp, Telegram and more" },
    { label: "Work use", left: "HeyGofer", right: "No separate license" },
    { label: "Where it runs", left: "Tie", right: "Dusk Bot on your laptop, HeyGofer in the cloud" },
    { label: "AI models", left: "Dusk Bot", right: "Free models included" },
    { label: "Approvals", left: "Close", right: "Finer levels against outside-text rules" },
    { label: "Price", left: "It depends", right: "Dusk Bot free on a laptop, HeyGofer cheaper in the cloud" },
    { label: "Overall", left: "It depends", right: "Dusk Bot free on your laptop, HeyGofer always on and for work" },
  ],
  overall: (
    <p>
      Start with Dusk Bot if you want a free app for personal use and your computer stays on. Choose HeyGofer when your helper should
      keep working with the laptop shut, answer you in your chat apps, or do work for your business.
    </p>
  ),
};

export const ALT: AltContent = {
  heading: "Dusk Bot alternatives: six options compared",
  lede: "Dusk Bot is a free app for personal use that gives each AI helper its own computer. These six alternatives differ on licenses for work, where they run, and which chat apps you can use.",
  short: (
    <p>
      For an always-on helper you text from your chat apps, with no work license to buy, we recommend <strong>HeyGofer</strong>, at $
      {PLAN.price} a month or free to host yourself. For another free app on your computer, look at <strong>MausBot</strong>. To host
      it yourself with phone apps, look at <strong>Rakazo</strong>.
    </p>
  ),
  why: (
    <>
      <p>From Dusk Bot&apos;s own docs and pricing:</p>
      <ul>
        <li>
          Its license is PolyForm Noncommercial, so using it for work needs a paid license (<Cite href={SOURCES.duskFaq}>Dusk Bot FAQ</Cite>
          ).
        </li>
        <li>
          On your own computer, bots stop when the computer sleeps. Dusk Cloud, which keeps them running, starts at $20 a month (
          <Cite href={SOURCES.duskPricing}>Dusk Bot pricing</Cite>).
        </li>
        <li>You talk to bots in its own apps, not in WhatsApp, Telegram or iMessage.</li>
      </ul>
      <p>If you want an open source license, a cheaper cloud, or your usual chat apps, another option may fit better.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer is the alternative for an always-on helper you can use for work. Its code is open source, and its hosted plan has no
        separate work license.
      </p>
      <p>
        Each gofer works on a cloud computer that keeps going with your laptop shut, with memory, skills, routines, teach-by-showing and
        approvals, and you text it from iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams or Google Chat.
      </p>
      <p>
        Hosted, it is ${PLAN.price} a month with {PLAN.includedHours} hours of computer time and a {PLAN.trialDays}-day free trial, or
        free to host yourself. It includes no free AI model and has no phone app or voice calls yet.
      </p>
    </>
  ),
  choose: [
    <>
      If you want an always-on helper in your chat apps, or will use it for work, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you want another free app with an Apache 2.0 license, <strong>look at MausBot</strong>.
    </>,
    <>
      If you will host it yourself and want phone apps and calls, <strong>look at Rakazo</strong>.
    </>,
    <>
      If you run coding agents as a team, <strong>look at OpenBot (openbot.run)</strong>.
    </>,
  ],
  questions: [
    [
      "What is the best Dusk Bot alternative?",
      `For an always-on helper you can use for work, HeyGofer: open source, $${PLAN.price} a month hosted, and it works in iMessage, WhatsApp and Telegram. For another free app on your own computer, MausBot.`,
    ],
    [
      "Which Dusk Bot alternatives allow work use for free?",
      "HeyGofer, Rakazo and MausBot are open source, with no separate work license. OpenBot (openbot.run) needs a work license like Dusk Bot does.",
    ],
    [
      "Is there a free Dusk Bot alternative?",
      "Yes. MausBot is free on your own computer, and HeyGofer and Rakazo are free to host on your own server.",
    ],
    ["Which alternative has a phone app?", "Rakazo, MausBot and Grok Bot have phone apps. HeyGofer works from the chat apps on your phone instead."],
  ],
};
