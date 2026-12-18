import { Cite, linkClass } from "@/components/compare/parts";
import { JOBS } from "@/content/jobs";
import { PLAN } from "@/content/pricing";
import { SOURCES } from "./sources";
import type { AltContent, VsContent } from "./types";

export const VS: VsContent = {
  heading: "Grok Bot vs HeyGofer: the open source alternative",
  lede: "Both give AI helpers their own computer, memory, skills, routines and approvals. HeyGofer is open source, runs on the AI model you choose, and you can host it yourself.",
  sourcesNote: "xAI's own pages and docs",
  rechecked: "We checked its prices and FAQ again on 18 December 2026.",
  short: (
    <>
      <p>
        HeyGofer wins for most people because it is open source, runs on any AI model, and costs ${PLAN.price} a month hosted or
        nothing to host yourself. Grok Bot wins if you need a meeting bot, payments at checkout or a company rollout. Choose HeyGofer
        for your own helper in your chat apps. Choose Grok Bot for a team on X&apos;s plans.
      </p>
    </>
  ),
  intro: (
    <>
      <p>
        xAI launched Grok Bot in beta on 11 August 2026 (<Cite href={SOURCES.xaiLaunch}>xAI launch post</Cite>), and it now comes with
        X Premium and above. Since then, people ask whether there is an open source version they can run themselves or point at their
        own AI model. HeyGofer is one.
      </p>
      <p>
        The two do the same core job: named AI helpers with a cloud computer that sign in to sites, keep notes, run on a schedule and
        ask before they act. The trade-off is control against convenience. Grok Bot is a finished hosted service with more features
        for companies. HeyGofer gives you the code, the choice of model and the choice of server.
      </p>
      <p>
        Below we compare source code and hosting, AI models, chat apps, the computer, control, and the features only Grok Bot has,
        then price.
      </p>
    </>
  ),
  table: [
    { label: "Best for", left: "Companies on X's plans that need meetings and admin", right: "One person who wants their own helper in their chat apps" },
    { label: "Source code", left: "Not published", right: "Open source, AGPL-3.0", winner: "right" },
    { label: "Host it yourself", left: "No. It runs only on xAI's computers, in the US", right: "Yes, with Docker on your own server", winner: "right" },
    {
      label: "AI model",
      left: "Chosen by Grok Bot for each task, with no model picker",
      right: "More than 35 providers, a Claude or ChatGPT subscription, or a model on your own computer",
      winner: "right",
    },
    {
      label: "Where you talk to it",
      left: "Its desktop and phone apps, X Chat, X, Slack and Microsoft Teams",
      right: "Web and desktop apps, email, iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams and Google Chat",
      winner: "right",
    },
    { label: "Cloud computer", left: "Yes, shared by your bots", right: "Yes, shared by your gofers", winner: "tie" },
    { label: "Teach by showing", left: "Yes", right: "Yes", winner: "tie" },
    { label: "Ready-made helpers", left: "A marketplace of prebuilt bots", right: `${JOBS.length} ready-made gofers`, winner: "tie" },
    { label: "Meetings, payments, phone apps", left: "All three", right: "None yet", winner: "left" },
    { label: "Price to start", left: "$30 a month, in X Premium", right: `Free to self-host, or $${PLAN.price} a month hosted`, winner: "right" },
    { label: "Our verdict", left: "Better for companies", right: "Better for most people", winner: "right" },
  ],
  categories: [
    {
      id: "open-source",
      title: "Is Grok Bot open source, and can you host it yourself?",
      winner: "HeyGofer",
      body: (
        <>
          <p>
            HeyGofer wins because its code is open and it runs on your own server. One script installs the app, the database and file
            storage with Docker Compose, and your gofers&apos; computers can run in Docker on the same machine. Your gofers, their notes
            and their files stay on hardware you control.
          </p>
          <p>
            xAI doesn&apos;t publish Grok Bot&apos;s source. Asked whether Grok Bot can run on-premises or on your own image, its docs
            answer &quot;No&quot;, and its bots and their computers run in the United States (
            <Cite href={SOURCES.xaiSecurity}>Grok Bot security</Cite>). xAI has released Grok Build, its coding agent, on GitHub (
            <Cite href={SOURCES.grokBuild}>Grok Build source</Cite>), but that is a separate product.
          </p>
          <p>
            Grok Bot is the better fit for a company that needs US data residency, which xAI offers. A self-hosted server gives you that
            only if you put it in the US yourself.
          </p>
        </>
      ),
      verdict: "HeyGofer, if you want to read the code or keep your data on your own server.",
    },
    {
      id: "models",
      title: "Can you pick the AI model?",
      winner: "HeyGofer",
      body: (
        <>
          <p>
            HeyGofer wins because you choose the model. Connect an API key from any of more than 35 providers, sign in with a Claude,
            ChatGPT or GitHub Copilot subscription you already pay for, or use a model on your own computer with Ollama, LM Studio,
            llama.cpp or vLLM through the desktop app. Each gofer can use a different model.
          </p>
          <p>
            Grok Bot has no model picker. It chooses a model for each task, from xAI or another provider, and doesn&apos;t show which
            one it used (<Cite href={SOURCES.xaiFaq}>Grok Bot FAQ</Cite>).
          </p>
          <p>Grok Bot&apos;s approach suits someone who would rather not think about models at all, and its usage is part of the plan.</p>
        </>
      ),
      verdict: "HeyGofer, unless you want xAI to choose for you.",
    },
    {
      id: "chat",
      title: "Where can you talk to it?",
      winner: "HeyGofer for chat apps, Grok Bot for phone apps",
      body: (
        <>
          <p>
            HeyGofer wins on chat apps. You can text a gofer from iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams or Google
            Chat, email it, or use the web or desktop app, and every place shows the same conversation. iMessage works through Photon, so
            you don&apos;t need a Mac.
          </p>
          <p>
            Grok Bot has desktop apps for macOS, Windows and Linux, phone apps for iOS and Android, X Chat, tagging @bot on X, and Team
            Bots in Slack (<Cite href={SOURCES.xaiFaq}>Grok Bot FAQ</Cite>). WhatsApp, Telegram and iMessage aren&apos;t on that list.
          </p>
          <p>HeyGofer has no phone app of its own. On a phone, you text it from your chat apps instead.</p>
        </>
      ),
      verdict: "HeyGofer for personal chat apps, Grok Bot if you want a dedicated phone app.",
    },
    {
      id: "computer",
      title: "What can it do on a computer?",
      winner: "A tie",
      body: (
        <>
          <p>
            Neither wins here. Both give your helpers a cloud computer that keeps working when your laptop is off. In both, you can watch
            the screen, take over for a step only you can do, and show a helper a task once so it can save it as a skill.
          </p>
          <p>
            Both can run commands on your own computer if you allow it, and send the cloud computer&apos;s web traffic through your own
            connection (<Cite href={SOURCES.xaiFaq}>Grok Bot FAQ</Cite>).
          </p>
          <p>
            On HeyGofer, each gofer is a separate user on the computer with its own browser profile, and on Windows the desktop app can
            let a gofer see your screen and click and type on it.
          </p>
        </>
      ),
      verdict: "A tie for everyday work on the computer.",
    },
    {
      id: "control",
      title: "How much control do you keep?",
      winner: "Close, with HeyGofer's rules in its code",
      body: (
        <>
          <p>
            HeyGofer wins narrowly because its rules are specific and you can check them in the code. Text from emails, web pages or other
            people can never widen what a gofer may do. A routine has a written list of what it may do alone, with limits such as
            &quot;at most 20 a day&quot;. An approval covers one exact action, once. The{" "}
            <a href="/security" className={linkClass}>
              security page
            </a>{" "}
            has the details.
          </p>
          <p>
            Grok Bot also asks before risky actions, has a second AI model review actions before they run, and fills in saved logins
            without the AI seeing the password (<Cite href={SOURCES.xaiSecurity}>Grok Bot security</Cite>).
          </p>
          <p>
            Grok Bot goes further for companies: it works with 1Password, and on enterprise plans it can send each model request to your
            own security server.
          </p>
        </>
      ),
      verdict: "Close. HeyGofer for rules you can read, Grok Bot for company security tools.",
    },
    {
      id: "grok-bot-only",
      title: "What does Grok Bot do that HeyGofer doesn't?",
      winner: "Grok Bot",
      body: (
        <>
          <p>Grok Bot wins this one outright, with four things HeyGofer doesn&apos;t have today:</p>
          <ul>
            <li>
              It joins Google Meet, Zoom and Teams calls, listens, and follows up afterwards (<Cite href={SOURCES.xaiBot}>Grok Bot page</Cite>
              ).
            </li>
            <li>
              It can pay at checkout with a card saved in its Vault or a wallet such as Link or Shop Pay (
              <Cite href={SOURCES.xaiComputer}>Grok Bot computer and apps</Cite>).
            </li>
            <li>It has iOS and Android apps and live voice chat.</li>
            <li>It has Team Bots, admin controls and US-only data residency for companies.</li>
          </ul>
          <p>On HeyGofer, the step that places an order on a checkout page waits for your confirmation, and you pay yourself.</p>
        </>
      ),
      verdict: "Grok Bot, if any of these is the reason you want a helper.",
    },
  ],
  pricing: {
    lead: (
      <p>
        For one person, Grok Bot costs $30 a month and HeyGofer costs ${PLAN.price} a month hosted, or nothing to host yourself, plus
        what your AI provider charges.
      </p>
    ),
    rows: [
      { label: "Free", left: "No free plan includes it", right: "Self-host on your own server" },
      { label: "Entry", left: "X Premium, $30 a month", right: `$${PLAN.price} a month, ${PLAN.includedHours} computer hours, ${PLAN.trialDays}-day free trial` },
      { label: "Higher tiers", left: "Super $100, Ultra $200 a month", right: `More computer time from credits, from $${PLAN.creditsFrom}` },
      { label: "AI usage", left: "A weekly pool in the plan, then prepaid credit", right: "Billed by your AI provider, or free with a local model" },
    ],
    body: (
      <>
        <p>
          Grok Bot&apos;s usage comes from the same weekly pool as Grok Build and the Grok apps, and prepaid credit covers more (
          <Cite href={SOURCES.xaiFaq}>Grok Bot FAQ</Cite>). Its price includes the AI, so you have one bill, and X Premium includes other
          perks on X (<Cite href={SOURCES.xaiPricing}>xAI pricing</Cite>).
        </p>
        <p>
          HeyGofer&apos;s price doesn&apos;t include the AI. If you already pay for Claude or ChatGPT, you sign in with that and add
          nothing for the model. If you use an API key, the provider bills you per use.
        </p>
        <p>
          <strong>HeyGofer costs less to start, and Grok Bot is simpler to budget.</strong>
        </p>
      </>
    ),
  },
  who: [
    <>
      <strong>You want the code, or your data on your own server.</strong> Choose HeyGofer and host it yourself.
    </>,
    <>
      <strong>You want to pick the model, or use a subscription you already pay for.</strong> Choose HeyGofer.
    </>,
    <>
      <strong>You want to text your helper from iMessage, WhatsApp or Telegram.</strong> Choose HeyGofer.
    </>,
    <>
      <strong>Your company works in Slack or Teams and needs a meeting bot and admin controls.</strong> Choose Grok Bot.
    </>,
  ],
  edge: "If you already have X Premium or above, try Grok Bot first, since it is in your plan. If you want a free app that runs on your laptop instead of a server, look at the Grok Bot alternatives list.",
  questions: [
    [
      "What computer does Grok Bot use?",
      "One cloud computer per person, shared by all your bots, with a browser, a command line and files. xAI's docs say each bot gets its own screen on it, and warn against using separate bots as a security boundary. A HeyGofer account also has one computer, where each gofer is its own user with its own browser profile.",
    ],
    ["Is HeyGofer better than Grok Bot?", "For one person who wants their own helper, yes: it is open source, runs on any model and starts at a third of the price. For a company that needs meetings, payments and admin controls, Grok Bot is the better fit."],
    ["Is Grok Bot free?", "No. xAI's pricing page lists Grok Bot in the Premium ($30 a month), Super ($100) and Ultra ($200) plans. The Free and $8 Plus plans don't include it."],
    [
      "Can I move from Grok Bot to HeyGofer?",
      "Partly. Ask your Grok Bot what it remembers about you, and paste the answer into Import in your gofer's Library. A skill kept as a folder with a SKILL.md file can be uploaded or added from GitHub. Routines, chat history and sign-ins stay in Grok Bot.",
    ],
    ["Can I use Grok Bot and HeyGofer together?", "Yes. They don't share data, but you can keep Grok Bot for work in Slack and a gofer for personal errands in iMessage or WhatsApp."],
    [
      "Can either of them buy things for me?",
      "Grok Bot can pay at checkout with a card saved in its Vault or a wallet such as Shop Pay, according to xAI's docs. HeyGofer doesn't keep payment cards today. On any checkout page, the step that places the order waits for your confirmation.",
    ],
  ],
  verdict: [
    { label: "Open source and hosting", left: "HeyGofer", right: "Grok Bot's code isn't published and runs only on xAI's computers" },
    { label: "AI model", left: "HeyGofer", right: "Any provider, a subscription or a local model" },
    { label: "Chat apps", left: "HeyGofer", right: "iMessage, WhatsApp and Telegram too" },
    { label: "Computer", left: "Tie", right: "Both have a cloud computer, takeover and teach-by-showing" },
    { label: "Control", left: "Close", right: "HeyGofer's rules are in its code; Grok Bot has company security tools" },
    { label: "Meetings, payments, phone apps", left: "Grok Bot", right: "HeyGofer has none of these yet" },
    { label: "Price", left: "HeyGofer", right: `Free to self-host, $${PLAN.price} a month hosted` },
    { label: "Overall", left: "HeyGofer", right: "For one person; Grok Bot for a company rollout" },
  ],
  overall: (
    <p>
      Choose HeyGofer if you want an open source helper on your own model, in your own chat apps, for ${PLAN.price} a month or free on
      your server. Choose Grok Bot if your company needs a meeting bot, payments and admin controls, and is happy for xAI to host it.
    </p>
  ),
};

export const ALT: AltContent = {
  heading: "Grok Bot alternatives: open source, self-hosted and hosted",
  lede: "Grok Bot gives AI helpers a cloud computer, but its code isn't published, it runs only on xAI's computers, and xAI picks the model. These eight alternatives change one or more of those.",
  short: (
    <p>
      For most people we recommend <strong>HeyGofer</strong>: open source, free to host yourself or ${PLAN.price} a month hosted, on
      any AI model, and you can text it from iMessage, WhatsApp or Telegram. <strong>Rakazo</strong> is the other open source pick to
      host yourself, and <strong>OpenClaw</strong> and <strong>Hermes Agent</strong> suit people happy in a terminal. For a free app on your own computer, look at <strong>Dusk Bot</strong> or <strong>MausBot</strong>.
    </p>
  ),
  why: (
    <>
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
        That suits a company already on X&apos;s plans. It is a weaker fit if you want the code, your own server, your own model, a
        lower price, or your personal chat apps.
      </p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer is the closest open source match to Grok Bot for one person. It does what Grok Bot does at its core: named helpers,
        called gofers, with a cloud computer where they browse, sign in and fill in forms, plus memory, skills, routines,
        teach-by-showing and approvals.
      </p>
      <p>
        You can text a gofer from iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams or Google Chat without running a
        server, and it runs on any of more than 35 AI providers, a Claude or ChatGPT subscription, or a model on your own computer.
      </p>
      <p>
        One script installs it on your own server with Docker. Hosted, it is ${PLAN.price} a month with {PLAN.includedHours} hours of
        computer time and a {PLAN.trialDays}-day free trial. It has no meeting bot, phone app or team plans yet.
      </p>
    </>
  ),
  choose: [
    <>
      If you want open source code, hosted for you or on your own server, and your personal chat apps, <strong>choose HeyGofer</strong>
      .
    </>,
    <>
      If you will host it yourself and want phone apps, calls and team spaces, <strong>look at Rakazo</strong>.
    </>,
    <>
      If you want a free app for personal use and your computer stays on, <strong>look at Dusk Bot or MausBot</strong>.
    </>,
    <>
      If you are a company bringing your own agents, <strong>look at OpenBot by CopilotKit</strong>.
    </>,
    <>
      If your company works in Slack or Microsoft Teams and needs a meeting bot, <strong>Grok Bot itself</strong> may be the right fit.
    </>,
  ],
  questions: [
    [
      "Is there an open source Grok Bot?",
      "Not from xAI: it doesn't publish Grok Bot's source. HeyGofer, Rakazo and MausBot are open source alternatives with the same shape: AI helpers with a computer, memory, routines and approvals. OpenClaw and Hermes Agent are open source agents you run on your own machine. Dusk Bot and OpenBot (openbot.run) publish their source under a noncommercial license.",
    ],
    [
      "Can I self-host something like Grok Bot?",
      "Not Grok Bot itself: xAI's docs say it runs only on xAI's computers. HeyGofer, Rakazo, Dusk Bot and MausBot install on your own server, and OpenBot by CopilotKit installs on Kubernetes.",
    ],
    [
      "Which Grok Bot alternative works in WhatsApp, Telegram or iMessage?",
      "HeyGofer's hosted version works in all three, with no server to run. Rakazo supports them on a server you host, MausBot lists Telegram and iMessage as coming soon, and OpenBot (openbot.run) links WhatsApp as a linked device.",
    ],
    [
      "What is the cheapest Grok Bot alternative?",
      `All eight have a free way to run them. Among hosted plans for one person, OpenBot by CopilotKit's cloud is $5 a user a month after 500 runs, HeyGofer is $${PLAN.price}, Rakazo and MausBot start at $15, and Dusk Bot at $20. Grok Bot starts at $30.`,
    ],
  ],
};
