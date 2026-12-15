import { Cite } from "@/components/compare/parts";
import { PLAN } from "@/content/pricing";
import { SOURCES } from "./sources";
import type { AltContent, VsContent } from "./types";

export const VS: VsContent = {
  heading: "MausBot vs HeyGofer: chat apps, setup and price",
  lede: "Two open source AI helpers with their own computer. MausBot runs the Claude Code and Codex agents on your computer as a team of bots. HeyGofer is hosted or self-hosted, and works in your chat apps today.",
  sourcesNote: "MausBot's website, pricing and GitHub repository",
  short: (
    <p>
      HeyGofer wins if you want to text your helper from iMessage, WhatsApp or Telegram today, with nothing to install, for $
      {PLAN.price} a month. MausBot wins if you already use Claude Code or Codex and want them as a team of bots, free on your computer.
      Choose HeyGofer for chat apps. Choose MausBot for command-line agents.
    </p>
  ),
  intro: (
    <>
      <p>
        MausBot, formerly OpenMausBot, calls itself the open source Grok Bot alternative, and its code is Apache 2.0 (
        <Cite href={SOURCES.mausGithub}>MausBot on GitHub</Cite>). HeyGofer is open source too, and both give AI helpers a computer,
        memory, routines and approvals.
      </p>
      <p>
        The trade-off is how they reach the AI and where you reach them. MausBot drives the agent programs installed on your computer
        and you talk to it in its own app. HeyGofer connects to AI providers directly, and you talk to it in your chat apps.
      </p>
      <p>Below we compare chat apps, setup, AI models, the computer and approvals, then price.</p>
    </>
  ),
  table: [
    { label: "Best for", left: "People who already use Claude Code or Codex", right: "People who want to text a helper from their chat apps" },
    { label: "Source code", left: "Open source, Apache 2.0", right: "Open source, AGPL-3.0", winner: "tie" },
    {
      label: "Chat apps",
      left: "Its own desktop and phone apps; Telegram and iMessage coming soon",
      right: "iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams, Google Chat and email",
      winner: "right",
    },
    { label: "Setup", left: "Install the app and a command-line agent", right: "Sign up in the browser, or one script on your server", winner: "right" },
    { label: "AI models", left: "Claude Code, Codex or Grok on your computer, or an API key", right: "More than 35 providers, subscriptions, or a local model", winner: "tie" },
    { label: "Free option", left: "The app on your computer", right: "Self-host on your own server", winner: "left" },
    { label: "Cloud entry plan", left: "$15 a month, 100 computer-hours", right: `$${PLAN.price} a month, ${PLAN.includedHours} computer hours`, winner: "tie" },
    { label: "Voice calls", left: "Yes, with your OpenAI key", right: "Voice notes, no calls", winner: "left" },
    { label: "Our verdict", left: "Better for command-line agent users", right: "Better for chat apps and no setup" },
  ],
  categories: [
    {
      id: "chat",
      title: "Where can you talk to your helpers?",
      winner: "HeyGofer",
      body: (
        <>
          <p>
            HeyGofer wins because it works in your chat apps today. You can text a gofer from iMessage, WhatsApp, Telegram, Slack,
            Discord, Microsoft Teams or Google Chat, email it, or use the web or desktop app.
          </p>
          <p>
            MausBot is a messaging app of its own, for Mac, Windows and Linux, with phone apps as companions. Its pricing page lists
            Telegram and iMessage as coming soon on the Pro and Max plans (<Cite href={SOURCES.mausPricing}>MausBot pricing</Cite>).
          </p>
          <p>MausBot&apos;s app treats bots like contacts, which suits someone who wants one place just for their bots.</p>
        </>
      ),
      verdict: "HeyGofer, until MausBot ships its chat apps.",
    },
    {
      id: "setup",
      title: "How hard is it to get started?",
      winner: "HeyGofer",
      body: (
        <>
          <p>
            HeyGofer wins on setup. You sign up in the browser, connect an AI account and text your first gofer, or install it on your
            own server with one script.
          </p>
          <p>
            MausBot asks you to install its app on your computer, then install and sign in to a supported agent such as Claude Code or
            Codex, and start your first bot from there (<Cite href={SOURCES.maus}>mausbot.com</Cite>).
          </p>
          <p>If you already use Claude Code or Codex every day, MausBot&apos;s setup takes a few minutes and reuses what you have.</p>
        </>
      ),
      verdict: "HeyGofer for most people, MausBot for people who already use these agents.",
    },
    {
      id: "models",
      title: "Which AI models can you use?",
      winner: "A tie",
      body: (
        <>
          <p>
            Neither wins, because they reach the AI in different ways. MausBot runs the Claude, Codex and Grok command-line agents
            already on your computer, with your own logins and subscriptions and no proxy in the middle, and also takes an API key (
            <Cite href={SOURCES.maus}>mausbot.com</Cite>).
          </p>
          <p>
            HeyGofer connects to more than 35 providers with an API key, a Claude, ChatGPT or GitHub Copilot subscription, or a model on
            your own computer, and each gofer can use a different one.
          </p>
        </>
      ),
      verdict: "A tie. Both run on the AI you already pay for.",
    },
    {
      id: "computer",
      title: "Where do the helpers work?",
      winner: "A tie",
      body: (
        <>
          <p>
            Neither wins outright. MausBot runs on your computer for free, keeps transcripts and keys on your own disk, and can give a bot
            a cloud desktop from a provider you connect or point it at your Mac (<Cite href={SOURCES.maus}>mausbot.com</Cite>). Its cloud
            plans keep bots running with your laptop shut.
          </p>
          <p>
            HeyGofer runs on a cloud computer from the start, where each gofer is a separate user with its own browser profile, and you
            can watch the screen, take over, or teach a task by doing it once.
          </p>
        </>
      ),
      verdict: "A tie. MausBot is local first, HeyGofer is cloud first.",
    },
    {
      id: "control",
      title: "How do approvals work?",
      winner: "HeyGofer, on what is published",
      body: (
        <>
          <p>
            HeyGofer publishes more of its rules. It has three approval modes, and text from emails, web pages or other people can never
            widen what a gofer may do. A routine has a written list of what it may do alone, and an approval covers one exact action
            once.
          </p>
          <p>
            MausBot says its bots ask before they act, through approval cards for cloud and local computers, and can ask for approval out
            loud on a call (<Cite href={SOURCES.mausGithub}>MausBot on GitHub</Cite>). We didn&apos;t find more detail on its modes in its
            public pages.
          </p>
        </>
      ),
      verdict: "HeyGofer, for rules you can read in full.",
    },
  ],
  pricing: {
    lead: (
      <p>
        On your own computer, MausBot is free. In the cloud, MausBot starts at $15 a month for 100 computer-hours and HeyGofer at $
        {PLAN.price} for {PLAN.includedHours}. With both, your AI provider bills you for the model.
      </p>
    ),
    rows: [
      { label: "Free", left: "The app on your computer", right: "Self-host on your own server" },
      { label: "Entry cloud plan", left: "Starter, $15 a month: 100 computer-hours, 5 bots awake", right: `$${PLAN.price} a month: ${PLAN.includedHours} computer hours` },
      { label: "Bigger plans", left: "Pro $49 (300 hours), Max $99 (800 hours)", right: `More computer time from credits, from $${PLAN.creditsFrom}` },
      { label: "Voice", left: "30 minutes to 3 hours of voice a month", right: "Voice notes" },
    ],
    body: (
      <>
        <p>
          MausBot&apos;s Starter plan keeps up to five bots awake and two working at once (
          <Cite href={SOURCES.mausPricing}>MausBot pricing</Cite>). Its larger plans include up to 800 computer-hours a month.
        </p>
        <p>
          <strong>HeyGofer costs less to start. MausBot gives more computer time on its bigger plans.</strong>
        </p>
      </>
    ),
  },
  who: [
    <>
      <strong>You want to text your helper from iMessage, WhatsApp or Telegram now.</strong> Choose HeyGofer.
    </>,
    <>
      <strong>You don&apos;t use command-line agents and want nothing to install.</strong> Choose HeyGofer.
    </>,
    <>
      <strong>You already run Claude Code or Codex and want a team of them.</strong> Choose MausBot.
    </>,
    <>
      <strong>You want it free on your own computer.</strong> Choose MausBot.
    </>,
  ],
  edge: "If you want phone apps, calls and team spaces on a server you host, look at Rakazo.",
  questions: [
    [
      "Is HeyGofer better than MausBot?",
      "For texting a helper from your chat apps with nothing to install, yes. If you already run Claude Code or Codex and want them as a team of bots for free, MausBot fits better.",
    ],
    ["Are both open source?", "Yes. MausBot is Apache 2.0, and HeyGofer's code is open source too."],
    [
      "Does MausBot work in Telegram or iMessage?",
      "Not yet. Its pricing page lists Telegram and iMessage as coming soon on the Pro and Max plans. HeyGofer works in both today.",
    ],
    [
      "Can I move from MausBot to HeyGofer?",
      "Partly. Ask your MausBot bot what it remembers about you and paste the answer into Import in your gofer's Library. Skills kept as folders with a SKILL.md file can be uploaded or added from GitHub.",
    ],
    ["Can I use MausBot and HeyGofer together?", "Yes. MausBot can take tasks from other agents over MCP, and HeyGofer has an MCP server of its own, so other tools can send work to either."],
  ],
  verdict: [
    { label: "Chat apps", left: "HeyGofer", right: "iMessage, WhatsApp and Telegram today" },
    { label: "Setup", left: "HeyGofer", right: "Nothing to install" },
    { label: "AI models", left: "Tie", right: "Both use the AI you already pay for" },
    { label: "Where it runs", left: "Tie", right: "MausBot local first, HeyGofer cloud first" },
    { label: "Approvals", left: "HeyGofer", right: "More of its rules are published" },
    { label: "Price", left: "It depends", right: "HeyGofer cheaper to start, MausBot more hours on big plans" },
    { label: "Overall", left: "It depends", right: "HeyGofer for chat apps, MausBot for command-line agents" },
  ],
  overall: (
    <p>
      Choose HeyGofer if you want a helper in your chat apps today, with nothing to install, for ${PLAN.price} a month or free on your
      server. Choose MausBot if you already work with Claude Code or Codex and want them as a team of bots on your own computer.
    </p>
  ),
};

export const ALT: AltContent = {
  heading: "MausBot alternatives: six options compared",
  lede: "MausBot turns the Claude Code and Codex agents on your computer into a team of bots. These six alternatives differ on setup, where they run, and which chat apps work today.",
  short: (
    <p>
      For a helper you text from iMessage, WhatsApp or Telegram today, with nothing to install, we recommend <strong>HeyGofer</strong>,
      at ${PLAN.price} a month or free to host yourself. For coding agents as a team, look at <strong>OpenBot (openbot.run)</strong>.
      For a self-hosted option with phone apps, look at <strong>Rakazo</strong>.
    </p>
  ),
  why: (
    <>
      <p>From MausBot&apos;s own pages:</p>
      <ul>
        <li>
          You start by installing its app and a command-line agent such as Claude Code or Codex (<Cite href={SOURCES.maus}>mausbot.com</Cite>
          ).
        </li>
        <li>
          Telegram and iMessage are listed as coming soon, on the Pro and Max plans (<Cite href={SOURCES.mausPricing}>MausBot pricing</Cite>
          ).
        </li>
        <li>On the free app, bots run while your computer is on.</li>
      </ul>
      <p>If you want chat apps now, nothing to install, or a hosted plan under $15, another option may fit better.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer is the alternative with chat apps today and nothing to install. You sign up in the browser, connect an AI account or a
        subscription, and text your gofer from iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams or Google Chat.
      </p>
      <p>
        Like MausBot, it is open source and each helper has a computer, memory, skills, routines and approvals. Unlike MausBot, it works
        on a cloud computer from the start, so routines run with your laptop shut.
      </p>
      <p>
        Hosted, it is ${PLAN.price} a month with {PLAN.includedHours} hours of computer time and a {PLAN.trialDays}-day free trial, or
        free to host yourself with one script. It has no phone app or voice calls yet.
      </p>
    </>
  ),
  choose: [
    <>
      If you want chat apps today and nothing to install, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you run many coding agents and want them to hand work to each other, <strong>look at OpenBot (openbot.run)</strong>.
    </>,
    <>
      If you will host it yourself and want phone apps and calls, <strong>look at Rakazo</strong>.
    </>,
    <>
      If you want a free app for personal use with free AI models included, <strong>look at Dusk Bot</strong>.
    </>,
  ],
  questions: [
    [
      "What is the best MausBot alternative?",
      `For a helper in your chat apps with nothing to install, HeyGofer, at $${PLAN.price} a month or free to host yourself. For running coding agents as a team, OpenBot (openbot.run).`,
    ],
    [
      "Which MausBot alternatives work in Telegram or iMessage today?",
      "HeyGofer works in Telegram, iMessage and WhatsApp on its hosted plan. Rakazo supports them on a server you host.",
    ],
    [
      "Which alternatives don't need Claude Code or Codex installed?",
      "HeyGofer, Rakazo, Dusk Bot and Grok Bot don't need them. OpenBot (openbot.run) runs command-line agents like MausBot does.",
    ],
    ["Is there an open source MausBot alternative?", "Yes. HeyGofer and Rakazo are open source, and both can run on your own server."],
  ],
};
