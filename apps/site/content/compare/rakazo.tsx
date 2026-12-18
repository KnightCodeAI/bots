import { Cite } from "@/components/compare/parts";
import { PLAN } from "@/content/pricing";
import { SOURCES } from "./sources";
import type { AltContent, VsContent } from "./types";

const RAKAZO_APPROVALS = "https://github.com/elie222/rakazo/blob/main/docs/approvals.md";

export const VS: VsContent = {
  heading: "Rakazo vs HeyGofer: price, chat apps and hosting",
  lede: "Two open source AI helpers with their own computer, memory, routines and approvals. Rakazo has more features for self-hosters and teams. HeyGofer costs less hosted and works in your personal chat apps without a server.",
  sourcesNote: "Rakazo's website, docs and GitHub repository",
  rechecked: "We checked its prices and computer docs again on 18 December 2026.",
  short: (
    <p>
      HeyGofer wins for one person who wants it hosted: ${PLAN.price} a month with {PLAN.includedHours} computer hours, and iMessage,
      WhatsApp and Telegram without a server. Rakazo wins for self-hosters and teams, with phone apps, calls and meetings. Choose
      HeyGofer for a hosted personal helper. Choose Rakazo to run it yourself for a team.
    </p>
  ),
  intro: (
    <>
      <p>
        Both are open source answers to Grok Bot, and both give named AI helpers a cloud computer, memory, routines, skills and approval
        rules. Rakazo is the older and larger project: its site says more than 18,000 people use it (
        <Cite href={SOURCES.rakazo}>rakazo.com</Cite>).
      </p>
      <p>
        The trade-off is features against price and simplicity. Rakazo adds phone apps, calls, meetings and team spaces. HeyGofer costs
        less on its hosted plan and puts personal chat apps on that plan.
      </p>
      <p>Below we compare chat apps, self-hosting, AI models, control, and the features only Rakazo has, then price.</p>
    </>
  ),
  table: [
    { label: "Best for", left: "Self-hosters and teams who want every feature", right: "One person who wants it hosted in their chat apps" },
    { label: "Source code", left: "Open source, Apache-2.0", right: "Open source, AGPL-3.0", winner: "tie" },
    { label: "Hosted price", left: "$15 a month, $7.50 of computer time included", right: `$${PLAN.price} a month, ${PLAN.includedHours} computer hours included`, winner: "right" },
    {
      label: "Chat apps on the hosted plan",
      left: "Slack and Microsoft Teams, by Rakazo's own account",
      right: "iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams, Google Chat and email",
      winner: "right",
    },
    { label: "Self-hosting", left: "Docker images, one-click deploys and 14 computer options", right: "One script with Docker Compose", winner: "left" },
    { label: "AI models", left: "Subscriptions, API keys or a local model", right: "Subscriptions, API keys or a local model", winner: "tie" },
    { label: "Approvals", left: "Ask, Auto and Never ask, with allow and block lists", right: "Ask, Auto and Never ask, with allow and block lists", winner: "tie" },
    { label: "Phone apps", left: "iPhone, iPad and Android", right: "None; you text it from your chat apps", winner: "left" },
    { label: "Calls and meetings", left: "Calls in the app; joins Zoom and Google Meet", right: "None yet", winner: "left" },
    { label: "Teams", left: "Shared spaces and team computers", right: "Personal accounts", winner: "left" },
    { label: "Our verdict", left: "Better for teams and self-hosting", right: "Better for a hosted personal helper" },
  ],
  categories: [
    {
      id: "chat",
      title: "Where can you talk to it on the hosted plan?",
      winner: "HeyGofer",
      body: (
        <>
          <p>
            HeyGofer wins because its hosted plan includes personal chat apps. You can text a gofer from iMessage, WhatsApp, Telegram,
            Slack, Discord, Microsoft Teams or Google Chat, or email it, without running a server. iMessage works through Photon, so you
            don&apos;t need a Mac.
          </p>
          <p>
            Rakazo supports Microsoft Teams, Slack, Telegram, WhatsApp, iMessage, SMS and Feishu, and its docs say Settings shows the
            chat apps configured on your server (<Cite href={SOURCES.rakazoChatApps}>Rakazo chat apps</Cite>). Its own Grok Bot page
            says that on Rakazo Cloud, Slack and Microsoft Teams are available, and WhatsApp, Telegram and iMessage need a self-hosted
            server (<Cite href={SOURCES.rakazoGrok}>Rakazo&apos;s Grok Bot page</Cite>).
          </p>
          <p>If you host Rakazo yourself, you can set up all of those chat apps, plus SMS and Feishu, which HeyGofer doesn&apos;t have.</p>
        </>
      ),
      verdict: "HeyGofer, if you want personal chat apps without running a server.",
    },
    {
      id: "self-host",
      title: "Which is easier to host yourself?",
      winner: "Rakazo",
      body: (
        <>
          <p>
            Rakazo wins on hosting choices. It publishes Docker images with an installer, offers one-click deploys to DigitalOcean,
            Railway and Render, and its pricing page lists 14 places a bot&apos;s computer can run, from Docker and Kubernetes to E2B and
            your own computer (<Cite href={SOURCES.rakazoGithub}>Rakazo on GitHub</Cite>,{" "}
            <Cite href={SOURCES.rakazoPricing}>Rakazo pricing</Cite>).
          </p>
          <p>
            HeyGofer installs with one script that sets up the app, the database and file storage with Docker Compose, and runs your
            gofers&apos; computers in Docker on the same machine or with E2B.
          </p>
          <p>For a single server, both take one script. Rakazo has more choices once you outgrow one machine.</p>
        </>
      ),
      verdict: "Rakazo, for more ways to host it.",
    },
    {
      id: "models",
      title: "Which AI models can you use?",
      winner: "A tie",
      body: (
        <>
          <p>
            Neither wins here. Both let you sign in with a Claude or ChatGPT subscription, connect API keys, or point at a model on your
            own computer such as Ollama or LM Studio, and both let each helper use a different model (
            <Cite href={SOURCES.rakazo}>rakazo.com</Cite>).
          </p>
          <p>
            HeyGofer lists more than 35 providers, adds GitHub Copilot subscriptions, and can use a separate model for work on the
            computer screen. Rakazo also offers credits for the models in its catalog, from $20 a month, if you don&apos;t want your own
            account (<Cite href={SOURCES.rakazoPricing}>Rakazo pricing</Cite>).
          </p>
        </>
      ),
      verdict: "A tie. Both run on the AI you already pay for.",
    },
    {
      id: "control",
      title: "How do approvals work?",
      winner: "A tie",
      body: (
        <>
          <p>
            Neither wins here, because the two work almost the same way. Both have Ask, Auto and Never ask modes, where Auto has a second
            AI model check each action against what you asked for. Both keep Always allow and Block lists, and both treat text a bot read
            in an email or web page as something that can never count as your request (
            <Cite href={RAKAZO_APPROVALS}>Rakazo approvals</Cite>).
          </p>
          <p>
            Both fill in saved passwords without the AI seeing them. Rakazo can also type saved card numbers to pay (
            <Cite href={SOURCES.rakazo}>rakazo.com</Cite>). HeyGofer keeps no cards, and the step that places an order waits for your
            confirmation.
          </p>
        </>
      ),
      verdict: "A tie, with Rakazo able to pay and HeyGofer leaving payment to you.",
    },
    {
      id: "rakazo-only",
      title: "What does Rakazo do that HeyGofer doesn't?",
      winner: "Rakazo",
      body: (
        <>
          <p>Rakazo wins this one, with features HeyGofer doesn&apos;t have today (<Cite href={SOURCES.rakazo}>rakazo.com</Cite>):</p>
          <ul>
            <li>iPhone, iPad and Android apps</li>
            <li>voice calls with your bot in the app, and joining Zoom or Google Meet for a transcript</li>
            <li>paying at checkout with a saved card</li>
            <li>private or shared team computers, and spaces for a team</li>
            <li>delegation to subagents</li>
          </ul>
          <p>
            HeyGofer has a few of its own: every gofer gets an email address, it works in Discord and Google Chat, and it can prepare
            work from your Gmail and calendar and message you when something needs you.
          </p>
        </>
      ),
      verdict: "Rakazo, if you need phone apps, calls or a team.",
    },
  ],
  pricing: {
    lead: (
      <p>
        Hosted, Rakazo starts at $15 a month and HeyGofer at ${PLAN.price}. Both are free to host yourself, and with both your AI
        provider bills you for the model.
      </p>
    ),
    rows: [
      { label: "Self-hosted", left: "Free", right: "Free" },
      { label: "Entry hosted plan", left: "$15 a month, or $12 billed yearly", right: `$${PLAN.price} a month` },
      { label: "Computer time included", left: "$7.50 of computer time a month", right: `${PLAN.includedHours} hours a month` },
      { label: "Free trial", left: "7 days, with $1 of computer time", right: `${PLAN.trialDays} days` },
      { label: "Higher tiers", left: "Pro $49, Max $99, Ultra $199 a month", right: `More computer time from credits, from $${PLAN.creditsFrom}` },
    ],
    body: (
      <>
        <p>
          Rakazo&apos;s plans count computer time in dollars, which only runs while a bot uses its computer, and its higher plans raise
          that allowance (<Cite href={SOURCES.rakazoPricing}>Rakazo pricing</Cite>). It also offers EU hosting and a managed dedicated
          server for $300 a month.
        </p>
        <p>
          <strong>HeyGofer costs less to start. Rakazo has more plans as your use grows.</strong>
        </p>
      </>
    ),
  },
  who: [
    <>
      <strong>You want a hosted helper you text from iMessage, WhatsApp or Telegram.</strong> Choose HeyGofer.
    </>,
    <>
      <strong>You want the lowest hosted price.</strong> Choose HeyGofer, at ${PLAN.price} a month.
    </>,
    <>
      <strong>You will host it yourself for a team, or want phone apps and calls.</strong> Choose Rakazo.
    </>,
    <>
      <strong>You need a bot in your Zoom or Google Meet calls.</strong> Choose Rakazo.
    </>,
  ],
  edge: "If you want neither a server nor a subscription and only use it on your own laptop, look at Dusk Bot or MausBot, whose apps are free on your own computer.",
  questions: [
    [
      "How do Rakazo computers work?",
      "Every Rakazo bot has a computer with a browser, a terminal, files and a desktop. By default the bots in a space share one Team Computer, each with its own screen and browser, and a bot can be given a Private one instead. You can watch the screen and take control. HeyGofer works in a similar way: each account has one computer, and each gofer is its own user on it with its own browser profile.",
    ],
    [
      "Is HeyGofer better than Rakazo?",
      `For one person who wants it hosted in personal chat apps, yes: it is $${PLAN.price} a month with ${PLAN.includedHours} computer hours. For self-hosting a team, or for phone apps, calls and meetings, Rakazo has more.`,
    ],
    ["Are both open source?", "Yes. Rakazo is Apache-2.0, and HeyGofer's code is open source too. You can read, change and host either one."],
    [
      "Can I move from Rakazo to HeyGofer?",
      "Partly. Ask your Rakazo bot what it remembers about you and paste the answer into Import in your gofer's Library. Skills kept as folders with a SKILL.md file can be uploaded or added from GitHub. Chats, routines and sign-ins don't move over.",
    ],
    ["Can I use Rakazo and HeyGofer together?", "Yes, side by side. They don't share data, so a helper in one doesn't see the other's notes or files."],
    [
      "Which one has better approvals?",
      "They work almost the same way: Ask, Auto and Never ask modes, allow and block lists, and outside text that can never count as your request. Rakazo can pay with a saved card; HeyGofer leaves the order step to you.",
    ],
  ],
  verdict: [
    { label: "Chat apps on the hosted plan", left: "HeyGofer", right: "Personal chat apps without a server" },
    { label: "Self-hosting", left: "Rakazo", right: "More images, deploys and computer options" },
    { label: "AI models", left: "Tie", right: "Both use your subscription, key or local model" },
    { label: "Approvals", left: "Tie", right: "The same three modes and lists" },
    { label: "Phone apps, calls, meetings, teams", left: "Rakazo", right: "HeyGofer has none of these yet" },
    { label: "Price", left: "HeyGofer", right: `$${PLAN.price} a month with ${PLAN.includedHours} hours` },
    { label: "Overall", left: "It depends", right: "HeyGofer for a hosted personal helper, Rakazo for teams and self-hosting" },
  ],
  overall: (
    <p>
      Choose HeyGofer if you want a hosted helper you text from your personal chat apps, for ${PLAN.price} a month. Choose Rakazo if
      you will run it yourself, work as a team, or need phone apps, calls and meetings.
    </p>
  ),
};

export const ALT: AltContent = {
  heading: "Rakazo alternatives: six options compared",
  lede: "Rakazo is an open source AI helper with its own computer that you can host yourself. These six alternatives differ on price, where they run, which chat apps you can use, and who they are for.",
  short: (
    <p>
      For a hosted helper you text from iMessage, WhatsApp or Telegram, we recommend <strong>HeyGofer</strong>, at ${PLAN.price} a
      month or free to host yourself. For a free app for personal use, look at <strong>Dusk Bot</strong> or <strong>MausBot</strong>.
      For a company rollout, look at <strong>Grok Bot</strong> or <strong>OpenBot by CopilotKit</strong>.
    </p>
  ),
  why: (
    <>
      <p>Rakazo does a lot, and its own pages give the reasons people still look elsewhere:</p>
      <ul>
        <li>
          On Rakazo Cloud, Slack and Microsoft Teams are available, and WhatsApp, Telegram and iMessage need a self-hosted server (
          <Cite href={SOURCES.rakazoGrok}>Rakazo&apos;s Grok Bot page</Cite>).
        </li>
        <li>
          The hosted Standard plan is $15 a month and includes $7.50 of computer time (<Cite href={SOURCES.rakazoPricing}>Rakazo pricing</Cite>
          ).
        </li>
        <li>Running it yourself means a server with Docker, or the desktop app running on your computer.</li>
      </ul>
      <p>If you want personal chat apps without a server, a lower price, or an app that needs no setup, another option may fit better.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer is the closest match to Rakazo at a lower hosted price. It is open source too, with the same kind of helpers: a cloud
        computer, memory, skills, routines, teach-by-showing, and Ask, Auto and Never ask approval modes.
      </p>
      <p>
        The difference is the hosted plan. You can text a gofer from iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams or
        Google Chat without running a server, and each gofer has its own email address.
      </p>
      <p>
        Hosted, it is ${PLAN.price} a month with {PLAN.includedHours} hours of computer time and a {PLAN.trialDays}-day free trial, or
        free to host yourself with one script. It has no phone app, calls or team plans yet.
      </p>
    </>
  ),
  choose: [
    <>
      If you want a hosted helper in your personal chat apps for less, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you want a free app for personal use on your own computer, <strong>look at Dusk Bot or MausBot</strong>.
    </>,
    <>
      If you run coding agents and want them to work as a team, <strong>look at OpenBot (openbot.run)</strong>.
    </>,
    <>
      If you are a company that needs SSO, audit logs or a meeting bot, <strong>look at OpenBot by CopilotKit or Grok Bot</strong>.
    </>,
  ],
  questions: [
    [
      "What is the best alternative to Rakazo?",
      `For one person who wants it hosted, HeyGofer: open source, $${PLAN.price} a month, and personal chat apps without a server. For a free personal app, Dusk Bot or MausBot.`,
    ],
    [
      "Is there a cheaper hosted alternative to Rakazo?",
      `Yes. HeyGofer is $${PLAN.price} a month with ${PLAN.includedHours} computer hours, and OpenBot by CopilotKit's cloud is $5 a user a month after 500 runs. Rakazo's hosted plan starts at $15.`,
    ],
    [
      "Which Rakazo alternatives are open source?",
      "HeyGofer and MausBot are open source, and OpenBot by CopilotKit's app is MIT with separately licensed services. Dusk Bot and OpenBot (openbot.run) publish their code under a noncommercial license.",
    ],
    [
      "Which alternative works in WhatsApp or iMessage without a server?",
      "HeyGofer's hosted plan works in iMessage, WhatsApp and Telegram. MausBot lists Telegram and iMessage as coming soon on its Pro and Max plans.",
    ],
  ],
};
