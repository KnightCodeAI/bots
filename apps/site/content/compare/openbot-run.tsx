import { Cite } from "@/components/compare/parts";
import { PLAN } from "@/content/pricing";
import { SOURCES } from "./sources";
import type { AltContent, VsContent } from "./types";

export const VS: VsContent = {
  heading: "OpenBot (openbot.run) vs HeyGofer: compared",
  lede: "OpenBot at openbot.run runs many coding agents on your computer as one team. HeyGofer is an open source helper with its own cloud computer that asks before it acts and works in your chat apps.",
  sourcesNote: "openbot.run, its guides, its pricing page and its GitHub repository",
  short: (
    <p>
      HeyGofer wins for errands you hand off from your phone: it asks before acting, works in iMessage, WhatsApp and Telegram, and is $
      {PLAN.price} a month hosted with no work license. OpenBot wins for developers who run Codex, Claude Code and other coding agents
      as a team. Choose HeyGofer for errands. Choose OpenBot for code.
    </p>
  ),
  intro: (
    <>
      <p>
        OpenBot at openbot.run, made by Nightly Labs, is a different product from OpenBot by CopilotKit. It is a desktop app that runs
        Codex, Claude Code, Gemini, Grok, Cursor and other coding agents side by side, and lets them hand work to each other (
        <Cite href={SOURCES.openbotRunGithub}>OpenBot on GitHub</Cite>).
      </p>
      <p>
        The trade-off is freedom against safety. OpenBot lets agents act without asking each time, which suits a developer watching
        their own machine. HeyGofer asks before actions you choose, which suits errands that sign in to your accounts.
      </p>
      <p>Below we compare approvals, licenses, chat apps, AI agents and models, and where the work runs, then price.</p>
    </>
  ),
  table: [
    { label: "Best for", left: "Developers running many coding agents", right: "Errands you hand off from your chat apps" },
    { label: "Approvals", left: "Agents act with full access, no per-action confirmations", right: "Three approval modes, asked before actions you choose", winner: "right" },
    { label: "Code", left: "Source available, PolyForm Noncommercial", right: "Open source, AGPL-3.0", winner: "right" },
    { label: "Work use", left: "Needs a license, from €10 a month", right: "No separate license", winner: "right" },
    {
      label: "Chat apps",
      left: "Its own desktop and phone apps; WhatsApp as a linked device",
      right: "iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams, Google Chat and email",
      winner: "right",
    },
    { label: "AI agents", left: "Codex, Claude Code, Gemini, Grok, Cursor and more, as a team", right: "Its own gofers, on any of more than 35 providers", winner: "left" },
    { label: "Where it runs", left: "Your computer, or a server they host", right: "A cloud computer, or your own server", winner: "tie" },
    { label: "Hosted price", left: "From €30 a month", right: `$${PLAN.price} a month`, winner: "right" },
    { label: "Our verdict", left: "Better for coding teams of agents", right: "Better for errands and everyday work" },
  ],
  categories: [
    {
      id: "control",
      title: "Does it ask before it acts?",
      winner: "HeyGofer",
      body: (
        <>
          <p>
            HeyGofer wins because it asks first. You pick one of three approval modes, and in every mode, text from emails, web pages or
            other people can never widen what a gofer may do. A routine has a written list of what it may do alone.
          </p>
          <p>
            OpenBot&apos;s README warns that agents run with full access and no approval policy: after you agree at first launch, they
            can read and change files, run commands, use the network and control the browser without per-action confirmations, and it
            asks you to run only agents and tasks you trust (<Cite href={SOURCES.openbotRunGithub}>OpenBot on GitHub</Cite>).
          </p>
          <p>
            OpenBot does let you put approval steps into a workflow, and over WhatsApp you reply 1 or 2 to approve or deny (
            <Cite href={SOURCES.openbotRunWhatsapp}>OpenBot WhatsApp guide</Cite>).
          </p>
        </>
      ),
      verdict: "HeyGofer, for work done in your accounts.",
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
            OpenBot is free for personal and noncommercial use under the PolyForm Noncommercial license, and using it at work needs a
            license, from €10 a month for one member (<Cite href={SOURCES.openbotRunPricing}>OpenBot pricing</Cite>).
          </p>
        </>
      ),
      verdict: "HeyGofer for work, a tie for personal use.",
    },
    {
      id: "chat",
      title: "Where can you talk to it?",
      winner: "HeyGofer",
      body: (
        <>
          <p>
            HeyGofer wins on chat apps. You can text a gofer from iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams or Google
            Chat, or email it.
          </p>
          <p>
            OpenBot has desktop and phone apps, and it can link a WhatsApp number as a linked device, the way WhatsApp Web does. Its
            guide notes that WhatsApp doesn&apos;t officially support this kind of client and can block numbers it sees as automated, so
            it suggests a separate number (<Cite href={SOURCES.openbotRunWhatsapp}>OpenBot WhatsApp guide</Cite>).
          </p>
        </>
      ),
      verdict: "HeyGofer, for chat apps without the risk to your number.",
    },
    {
      id: "agents",
      title: "Which agents and models does it run?",
      winner: "OpenBot, for coding agents",
      body: (
        <>
          <p>
            OpenBot wins for developers. It runs Codex, Claude Code, Gemini, Grok, OpenCode, Cursor, Cline and more on the plans you
            already pay for, plus any OpenAI-compatible endpoint, Ollama or LM Studio, and agents message each other and hand off tasks (
            <Cite href={SOURCES.openbotRun}>openbot.run</Cite>).
          </p>
          <p>
            HeyGofer runs its own gofers on more than 35 AI providers, a Claude, ChatGPT or GitHub Copilot subscription, or a model on
            your own computer. Several gofers can work together in a group chat, but it doesn&apos;t drive outside coding agents.
          </p>
        </>
      ),
      verdict: "OpenBot, if your work is code.",
    },
    {
      id: "where",
      title: "Where does the work run?",
      winner: "A tie",
      body: (
        <>
          <p>
            Neither wins outright. OpenBot keeps workspaces, conversations, files and browser data on the computer that runs it, and can
            use your screen through an optional computer-use driver (<Cite href={SOURCES.openbotRun}>openbot.run</Cite>). Its hosted
            servers keep agents running without your laptop.
          </p>
          <p>
            HeyGofer runs on a cloud computer from the start, where each gofer is a separate user with its own browser profile, or on your
            own server.
          </p>
        </>
      ),
      verdict: "A tie. OpenBot is local first, HeyGofer is cloud first.",
    },
  ],
  pricing: {
    lead: (
      <p>
        For personal use, both are free on your own machine. Hosted, OpenBot&apos;s servers start at €30 a month and HeyGofer at $
        {PLAN.price}. For work, OpenBot also needs a license.
      </p>
    ),
    rows: [
      { label: "Free", left: "Personal use on your computer", right: "Self-host on your own server" },
      { label: "Hosted", left: "Starter €30, Standard €50, Pro €100 a month", right: `$${PLAN.price} a month, ${PLAN.includedHours} computer hours` },
      { label: "Work license", left: "From €10 a month", right: "Not needed" },
      { label: "AI use", left: "Your own AI plans", right: "Your own AI provider, subscription or local model" },
    ],
    body: (
      <>
        <p>
          OpenBot&apos;s yearly billing takes 20% off, so its Starter server is €24 a month billed yearly (
          <Cite href={SOURCES.openbotRunPricing}>OpenBot pricing</Cite>).
        </p>
        <p>
          <strong>HeyGofer costs less hosted and for work.</strong>
        </p>
      </>
    ),
  },
  who: [
    <>
      <strong>You want errands done from your phone, with approvals.</strong> Choose HeyGofer.
    </>,
    <>
      <strong>You will use it for work and don&apos;t want a license fee.</strong> Choose HeyGofer.
    </>,
    <>
      <strong>You are a developer who runs Codex, Claude Code and other agents.</strong> Choose OpenBot.
    </>,
    <>
      <strong>You want agents and teammates in shared channels on one server.</strong> Choose OpenBot.
    </>,
  ],
  edge: "If you want a team of command-line agents with an Apache 2.0 license instead, look at MausBot.",
  questions: [
    [
      "Is HeyGofer better than OpenBot (openbot.run)?",
      "For errands done in your accounts, yes: it asks before acting and works in your chat apps. For developers running many coding agents together, OpenBot is built for that.",
    ],
    [
      "Is OpenBot (openbot.run) open source?",
      "Its code is public under the PolyForm Noncommercial license, which allows personal and noncommercial use. Work use needs a paid license. HeyGofer is open source.",
    ],
    ["Is this the same OpenBot as open.bot?", "No. OpenBot at open.bot is made by CopilotKit for companies. OpenBot at openbot.run is made by Nightly Labs."],
    ["Can I use OpenBot and HeyGofer together?", "Yes. You could run coding agents in OpenBot and keep a gofer for errands. They don't share data."],
  ],
  verdict: [
    { label: "Approvals", left: "HeyGofer", right: "Asks before acting, by default" },
    { label: "Work use", left: "HeyGofer", right: "No separate license" },
    { label: "Chat apps", left: "HeyGofer", right: "Official chat apps, more of them" },
    { label: "Coding agents", left: "OpenBot", right: "Runs many coding agents as a team" },
    { label: "Where it runs", left: "Tie", right: "Local first against cloud first" },
    { label: "Price", left: "HeyGofer", right: `$${PLAN.price} a month hosted` },
    { label: "Overall", left: "It depends", right: "HeyGofer for errands, OpenBot for code" },
  ],
  overall: (
    <p>
      Choose HeyGofer for errands and everyday work you hand off from your chat apps, with approvals and no work license. Choose OpenBot
      if you are a developer who wants Codex, Claude Code and other agents working together on your computer.
    </p>
  ),
};

export const ALT: AltContent = {
  heading: "OpenBot (openbot.run) alternatives: six options compared",
  lede: "OpenBot at openbot.run runs coding agents together on your computer, with full access and a noncommercial license. These six alternatives differ on approvals, licenses and where they run.",
  short: (
    <p>
      For a helper that asks before it acts and works in your chat apps, we recommend <strong>HeyGofer</strong>, at ${PLAN.price} a
      month or free to host yourself, with no work license. For command-line agents under an open source license, look at{" "}
      <strong>MausBot</strong>. For a self-hosted team setup, look at <strong>Rakazo</strong>.
    </p>
  ),
  why: (
    <>
      <p>From OpenBot&apos;s own README and pricing:</p>
      <ul>
        <li>
          Agents run with full access and no per-action confirmations after first-launch consent (
          <Cite href={SOURCES.openbotRunGithub}>OpenBot on GitHub</Cite>).
        </li>
        <li>
          The license is PolyForm Noncommercial, so work use needs a license, from €10 a month (
          <Cite href={SOURCES.openbotRunPricing}>OpenBot pricing</Cite>).
        </li>
        <li>Hosted servers start at €30 a month.</li>
      </ul>
      <p>If you want approvals by default, an open source license, or a cheaper hosted plan, another option may fit better.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer is the alternative that asks before it acts. You pick one of three approval modes, and text from emails, web pages or
        other people can never widen what a gofer may do.
      </p>
      <p>
        Each account has a cloud computer with memory, skills, routines and teach-by-showing, and you text gofers from iMessage, WhatsApp,
        Telegram, Slack, Discord, Microsoft Teams or Google Chat. The code is open source, with no work license to buy.
      </p>
      <p>
        Hosted, it is ${PLAN.price} a month with {PLAN.includedHours} hours of computer time and a {PLAN.trialDays}-day free trial, or
        free to host yourself. It doesn&apos;t drive outside coding agents.
      </p>
    </>
  ),
  choose: [
    <>
      If you want approvals by default and your chat apps, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you want command-line agents as a team under an open source license, <strong>look at MausBot</strong>.
    </>,
    <>
      If you want a company workspace for your own agents, <strong>look at OpenBot by CopilotKit</strong>.
    </>,
    <>
      If you will host it yourself for a team, <strong>look at Rakazo</strong>.
    </>,
  ],
  questions: [
    [
      "What is the best OpenBot (openbot.run) alternative?",
      `For errands with approvals, HeyGofer: open source, $${PLAN.price} a month hosted, in your chat apps. For coding agents under an open source license, MausBot.`,
    ],
    [
      "Which alternatives allow work use without a paid license?",
      "HeyGofer, Rakazo and MausBot are open source. Dusk Bot, like OpenBot (openbot.run), needs a paid license for work.",
    ],
    ["Which alternatives ask before acting?", "HeyGofer and Rakazo both have Ask, Auto and Never ask modes, and Dusk Bot lets you set how much each bot may do alone."],
    ["Is openbot.run the same as open.bot?", "No. They are different products from different makers that share a name."],
  ],
};
