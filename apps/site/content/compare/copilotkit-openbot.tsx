import { Cite } from "@/components/compare/parts";
import { JOBS } from "@/content/jobs";
import { PLAN } from "@/content/pricing";
import { SOURCES } from "./sources";
import type { AltContent, VsContent } from "./types";

export const VS: VsContent = {
  heading: "OpenBot by CopilotKit vs HeyGofer: who each is for",
  lede: "OpenBot by CopilotKit is a workspace where companies run their own AI agents with SSO, approvals and audit logs. HeyGofer is an open source helper for one person, with its own computer, that you text from your chat apps.",
  sourcesNote: "open.bot, its pricing page and its GitHub repository",
  short: (
    <p>
      HeyGofer wins for one person: a helper with its own cloud computer that you text from iMessage, WhatsApp or Telegram, and one
      script to host it yourself. OpenBot by CopilotKit wins for companies that bring their own agents and need SSO and audit logs.
      Choose HeyGofer for yourself. Choose OpenBot for your company.
    </p>
  ),
  intro: (
    <>
      <p>
        CopilotKit, the company behind the AG-UI agent protocol, describes OpenBot as &quot;the modular, self-hostable,
        enterprise-ready agent workspace&quot; (<Cite href={SOURCES.openBot}>open.bot</Cite>). HeyGofer is built for one person and
        their errands.
      </p>
      <p>
        Both are open source, both can run on your own servers, and both let you pick the AI model. The difference is the buyer. OpenBot
        is a platform for a company&apos;s engineers and admins. HeyGofer is a helper you sign up for and text.
      </p>
      <p>Below we compare who each is for, self-hosting and licenses, chat apps, the computer and AI models, then price.</p>
    </>
  ),
  table: [
    { label: "Best for", left: "Companies running their own agents", right: "One person who wants a helper in their chat apps" },
    { label: "Code", left: "MIT app; CopilotKit Intelligence licensed separately", right: "Open source, AGPL-3.0", winner: "right" },
    { label: "Self-hosting", left: "Your laptop, or Kubernetes with Helm on AWS, Azure or Google Cloud", right: "One script with Docker Compose on one server", winner: "tie" },
    {
      label: "Where you talk to it",
      left: "Mac, Windows, web, iOS, Android, Slack and Microsoft Teams",
      right: "Web and desktop apps, email, iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams and Google Chat",
      winner: "tie",
    },
    { label: "Your own agents", left: "Yes, through AG-UI", right: "No; you use HeyGofer's gofers", winner: "left" },
    { label: "Company controls", left: "SSO, role-based access, audit logs, written policies", right: "Personal accounts", winner: "left" },
    { label: "AI models", left: "Your subscriptions, API keys or open models", right: "Your subscriptions, API keys or local models", winner: "tie" },
    { label: "Personal price", left: "Free on your desktop; cloud $5 a user a month after 500 runs", right: `Free to self-host, or $${PLAN.price} a month hosted`, winner: "left" },
    { label: "Our verdict", left: "Better for companies", right: "Better for one person" },
  ],
  categories: [
    {
      id: "audience",
      title: "Who is each one for?",
      winner: "Depends on who you are",
      body: (
        <>
          <p>
            OpenBot wins for companies. It brings agents your engineers already wrote, with the Claude Agent SDK, LangChain or Google ADK,
            into one workspace, and adds SSO, approvals, audit logs and deployment into your own cloud network (
            <Cite href={SOURCES.openBot}>open.bot</Cite>). Its rules are written as Cedar policies, and its audit page lists what was
            allowed and refused (<Cite href={SOURCES.openBotGithub}>OpenBot on GitHub</Cite>).
          </p>
          <p>
            HeyGofer wins for one person. You sign up, connect an AI account and text a gofer an errand. It comes with {JOBS.length}
            ready-made gofers for common jobs, and you don&apos;t write or bring an agent.
          </p>
        </>
      ),
      verdict: "OpenBot for a company platform, HeyGofer for your own helper.",
    },
    {
      id: "self-host",
      title: "What does it take to host it yourself?",
      winner: "HeyGofer, for one server",
      body: (
        <>
          <p>
            HeyGofer is simpler on one server. One script sets up the app, the database, file storage and your gofers&apos; computers with
            Docker Compose, and every part of it is open source.
          </p>
          <p>
            OpenBot&apos;s app is MIT-licensed, and it uses CopilotKit Intelligence for conversations, memory and governance, which is
            licensed separately. On your laptop a free local license is set up for you; on Kubernetes you need a trial license to evaluate
            and a production license after that (<Cite href={SOURCES.openBotGithub}>OpenBot on GitHub</Cite>).
          </p>
          <p>For a company that already runs Kubernetes, OpenBot&apos;s Helm chart fits the way it deploys everything else.</p>
        </>
      ),
      verdict: "HeyGofer for a single server, OpenBot for a company cluster.",
    },
    {
      id: "chat",
      title: "Where can you talk to it?",
      winner: "HeyGofer for personal chat apps",
      body: (
        <>
          <p>
            HeyGofer wins on personal chat apps. You can text a gofer from iMessage, WhatsApp, Telegram, Discord or Google Chat, as well as
            Slack and Microsoft Teams, or email it.
          </p>
          <p>
            OpenBot has its own apps for Mac, Windows, web, iOS and Android, and reaches people in Slack and Microsoft Teams (
            <Cite href={SOURCES.openBotGithub}>OpenBot on GitHub</Cite>). Those suit a workplace, and its phone apps are something
            HeyGofer doesn&apos;t have.
          </p>
        </>
      ),
      verdict: "HeyGofer for personal chats, OpenBot for work apps and phone apps.",
    },
    {
      id: "computer",
      title: "What can the helpers do on a computer?",
      winner: "HeyGofer",
      body: (
        <>
          <p>
            HeyGofer wins for errands on the web. Every account has a cloud computer where each gofer is a separate user with its own
            browser profile. You can watch the screen, take over for a sign-in, and teach a task by doing it once.
          </p>
          <p>
            OpenBot&apos;s personal plan lets bots work in a browser that OpenBot Cloud hosts (
            <Cite href={SOURCES.openBotPricing}>OpenBot pricing</Cite>), and it can also learn a process by watching you do it once (
            <Cite href={SOURCES.openBot}>open.bot</Cite>). Its evaluation install runs every bot on one shared computer, which its README
            says suits a proof of concept only.
          </p>
        </>
      ),
      verdict: "HeyGofer, for a full computer per account.",
    },
    {
      id: "models",
      title: "Which AI models can you use?",
      winner: "A tie",
      body: (
        <>
          <p>
            Neither wins. OpenBot uses OpenAI, Claude, Gemini or Grok with your own subscriptions or keys, or open models such as Kimi,
            DeepSeek and Qwen (<Cite href={SOURCES.openBot}>open.bot</Cite>). HeyGofer connects to more than 35 providers, a Claude,
            ChatGPT or GitHub Copilot subscription, or a model on your own computer.
          </p>
        </>
      ),
      verdict: "A tie. Both use your own AI.",
    },
  ],
  pricing: {
    lead: (
      <p>
        For one person, OpenBot&apos;s cloud is $5 a month after 500 completed runs, and HeyGofer is ${PLAN.price} a month hosted. Both
        are free on your own machine, and with both your AI provider bills you for the model.
      </p>
    ),
    rows: [
      { label: "Free", left: "On your desktop, and the first 500 cloud runs", right: "Self-host on your own server" },
      { label: "Personal cloud", left: "$5 a user a month after 500 runs", right: `$${PLAN.price} a month, ${PLAN.includedHours} computer hours` },
      { label: "Company plan", left: "Up to $29 a user a month, or a yearly contract", right: "None yet" },
      { label: "Model use", left: "Your provider bills you; 5% on company model spend over $5,000 a month", right: "Your provider bills you" },
    ],
    body: (
      <>
        <p>
          OpenBot for Business costs the same self-hosted or hosted, and adds SSO, air-gapped deployment and 24/7 support on yearly
          contracts (<Cite href={SOURCES.openBotPricing}>OpenBot pricing</Cite>).
        </p>
        <p>
          <strong>OpenBot is cheaper for light personal use. HeyGofer includes a full cloud computer in its price.</strong>
        </p>
      </>
    ),
  },
  who: [
    <>
      <strong>You want a helper for your own errands, in your chat apps.</strong> Choose HeyGofer.
    </>,
    <>
      <strong>You want to host it yourself on one server without license keys.</strong> Choose HeyGofer.
    </>,
    <>
      <strong>Your company has its own agents and needs SSO and audit logs.</strong> Choose OpenBot by CopilotKit.
    </>,
    <>
      <strong>You deploy everything on Kubernetes.</strong> Choose OpenBot by CopilotKit.
    </>,
  ],
  edge: "If you are a company that wants a finished hosted product with a meeting bot instead of a platform, look at Grok Bot.",
  questions: [
    [
      "Is HeyGofer better than OpenBot by CopilotKit?",
      "For one person who wants a helper in their chat apps, yes. For a company that runs its own agents and needs SSO, audit logs and Kubernetes, OpenBot is built for that and HeyGofer isn't.",
    ],
    [
      "Is OpenBot by CopilotKit open source?",
      "Its app is MIT-licensed. Its CopilotKit Intelligence services, which handle conversations, memory and governance, are licensed separately, with a free local license for your laptop and a paid one for production.",
    ],
    [
      "Is this the same OpenBot as openbot.run?",
      "No. OpenBot at open.bot is made by CopilotKit. OpenBot at openbot.run is a different product, a desktop app for running coding agents together.",
    ],
    ["Can I use OpenBot and HeyGofer together?", "Yes. A company could run OpenBot for its own agents while people use a gofer for personal errands. They don't share data."],
  ],
  verdict: [
    { label: "Who it is for", left: "Depends", right: "OpenBot for companies, HeyGofer for one person" },
    { label: "Self-hosting", left: "Depends", right: "HeyGofer on one server, OpenBot on Kubernetes" },
    { label: "Chat apps", left: "HeyGofer", right: "iMessage, WhatsApp and Telegram" },
    { label: "Computer", left: "HeyGofer", right: "A full cloud computer per account" },
    { label: "AI models", left: "Tie", right: "Both use your own AI" },
    { label: "Price", left: "OpenBot", right: "$5 a month for light personal cloud use" },
    { label: "Overall", left: "It depends", right: "HeyGofer for yourself, OpenBot for your company" },
  ],
  overall: (
    <p>
      These two rarely compete for the same buyer. Choose HeyGofer for a helper you text from your chat apps. Choose OpenBot by
      CopilotKit if your company wants its own agents in a governed workspace on its own cloud.
    </p>
  ),
};

export const ALT: AltContent = {
  heading: "OpenBot by CopilotKit alternatives: six options compared",
  lede: "OpenBot by CopilotKit is a company workspace for your own AI agents. These six alternatives range from a helper for one person to finished hosted products, open source and not.",
  short: (
    <p>
      For one person who wants a helper with its own computer, in iMessage, WhatsApp or Telegram, we recommend{" "}
      <strong>HeyGofer</strong>, at ${PLAN.price} a month or free to host yourself. For a self-hosted team setup, look at{" "}
      <strong>Rakazo</strong>. For a finished hosted product for companies, look at <strong>Grok Bot</strong>.
    </p>
  ),
  why: (
    <>
      <p>From OpenBot&apos;s own pages:</p>
      <ul>
        <li>
          It is built for companies bringing their own agents, with SSO, approvals, audit logs and Kubernetes (
          <Cite href={SOURCES.openBot}>open.bot</Cite>).
        </li>
        <li>
          Its CopilotKit Intelligence services need a separate license in production (<Cite href={SOURCES.openBotGithub}>OpenBot on GitHub</Cite>
          ).
        </li>
        <li>Its chat apps are Slack and Microsoft Teams, alongside its own apps.</li>
      </ul>
      <p>If you are one person, want personal chat apps, or want every part open source, another option may fit better.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer is the alternative for one person. You don&apos;t bring an agent: you sign up, connect an AI account, and text a gofer
        from iMessage, WhatsApp, Telegram, Slack, Discord, Microsoft Teams or Google Chat.
      </p>
      <p>
        Each account has a cloud computer where gofers browse, sign in and fill in forms, with memory, skills, routines,
        teach-by-showing and approvals. The whole thing is open source, and one script installs it on your own server.
      </p>
      <p>
        Hosted, it is ${PLAN.price} a month with {PLAN.includedHours} hours of computer time and a {PLAN.trialDays}-day free trial. It
        has no company plan, SSO or phone app yet.
      </p>
    </>
  ),
  choose: [
    <>
      If you are one person who wants a helper in your chat apps, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you will host it yourself for a team and want phone apps, <strong>look at Rakazo</strong>.
    </>,
    <>
      If you want a finished hosted product for a company, with a meeting bot, <strong>look at Grok Bot</strong>.
    </>,
    <>
      If you want a free app on your own computer, <strong>look at Dusk Bot or MausBot</strong>.
    </>,
  ],
  questions: [
    [
      "What is the best alternative to OpenBot by CopilotKit for one person?",
      `HeyGofer: open source, $${PLAN.price} a month hosted or free to host yourself, with its own cloud computer and your personal chat apps.`,
    ],
    [
      "Which alternatives are fully open source?",
      "HeyGofer, Rakazo and MausBot publish all their code under open source licenses. Dusk Bot and OpenBot (openbot.run) use a noncommercial license.",
    ],
    [
      "Which alternative suits a company?",
      "Grok Bot has team and enterprise plans with admin controls, and Rakazo has shared team spaces you can host yourself.",
    ],
    ["Is OpenBot by CopilotKit the same as openbot.run?", "No. They are different products from different makers that share a name."],
  ],
};
