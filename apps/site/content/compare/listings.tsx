import { Cite } from "@/components/compare/parts";
import { PLAN } from "@/content/pricing";
import type { ListingSlug } from "./registry";
import { MORE_LISTINGS } from "./more-listings";
import { SOURCES } from "./sources";
import type { Listing } from "./types";

export const HEYGOFER_LISTING: Omit<Listing, "body"> = {
  name: "HeyGofer",
  runs: "Our hosted cloud computer, or your own server",
  price: `Free to self-host, or $${PLAN.price} a month hosted`,
  code: "Open source",
  bestFor: "Texting a helper from your chat apps, on any AI model",
};

export const LISTINGS: Record<ListingSlug, Listing> = {
  ...MORE_LISTINGS,
  "grok-bot": {
    name: "Grok Bot",
    runs: "xAI's cloud computers, in the US",
    price: "From $30 a month, in X Premium",
    code: "Not published",
    bestFor: "Companies in Slack or Teams that want a meeting bot",
    body: (
      <>
        <p>
          Grok Bot is the most complete hosted product on this list. xAI gives each person a cloud computer for their bots, and the
          bots join Google Meet, Zoom and Teams calls (<Cite href={SOURCES.xaiBot}>Grok Bot page</Cite>).
        </p>
        <p>
          It can pay at checkout with a saved card or a wallet such as Shop Pay, and it has desktop and phone apps, X Chat, and Team
          Bots in Slack (<Cite href={SOURCES.xaiFaq}>Grok Bot FAQ</Cite>). Its code isn&apos;t published, it runs only on xAI&apos;s
          computers, and xAI picks the model for each task.
        </p>
        <p>
          It comes with X Premium at $30 a month, Super at $100 and Ultra at $200 (<Cite href={SOURCES.xaiPricing}>xAI pricing</Cite>
          ).
        </p>
      </>
    ),
  },
  rakazo: {
    name: "Rakazo",
    runs: "Your own server or computer, or Rakazo's cloud",
    price: "Free to self-host, or $15 a month hosted",
    code: "Open source, Apache-2.0",
    bestFor: "Self-hosters who want phone apps, calls and team spaces",
    body: (
      <>
        <p>
          Rakazo has the most features of the open source options here. Its bots get a computer, routines, memory, group chats and
          pages, and they can call you in the app and join Zoom or Google Meet for a transcript (
          <Cite href={SOURCES.rakazo}>rakazo.com</Cite>).
        </p>
        <p>
          It has web, desktop, iPhone and Android apps, and its pricing page lists 14 places a bot&apos;s computer can run, including
          Docker and your own computer. The code is Apache-2.0.
        </p>
        <p>
          Self-hosting is free. The hosted Standard plan is $15 a month with $7.50 of computer time, and plans go up to $199 (
          <Cite href={SOURCES.rakazoPricing}>Rakazo pricing</Cite>).
        </p>
      </>
    ),
  },
  "dusk-bot": {
    name: "Dusk Bot",
    runs: "Your computer, your server, or Dusk Cloud",
    price: "Free for personal use; cloud from $20 a month",
    code: "Source available, noncommercial license",
    bestFor: "A free app for personal use on your own computer",
    body: (
      <>
        <p>
          Dusk Bot is the easiest free start for personal use. The app runs on macOS, Windows and Ubuntu with every feature, needs no
          account, and comes with free AI models, so you can begin without an AI subscription (
          <Cite href={SOURCES.duskFaq}>Dusk Bot FAQ</Cite>).
        </p>
        <p>
          Each bot can have its own desktop, and you talk to bots in the app, by voice, or from its phone app. Its license is
          PolyForm Noncommercial, so using it for work needs a paid license.
        </p>
        <p>
          Dusk Cloud, which keeps bots working with your laptop shut, is $20 a month for Plus and $50 for Pro, which includes a work
          license for one person (<Cite href={SOURCES.duskPricing}>Dusk Bot pricing</Cite>).
        </p>
      </>
    ),
  },
  mausbot: {
    name: "MausBot",
    runs: "Your computer, your server, or MausBot's cloud",
    price: "Free on your computer; cloud from $15 a month",
    code: "Open source, Apache 2.0",
    bestFor: "Running Claude Code or Codex as a team of bots",
    body: (
      <>
        <p>
          MausBot turns the Claude Code, Codex and Grok command-line agents already on your computer into a team of bots, using your
          own logins and subscriptions (<Cite href={SOURCES.maus}>mausbot.com</Cite>).
        </p>
        <p>
          It is a desktop app with phone companion apps and live voice calls, and it connects hundreds of apps through Composio. The
          code is Apache 2.0, formerly called OpenMausBot (<Cite href={SOURCES.mausGithub}>MausBot on GitHub</Cite>).
        </p>
        <p>
          The app is free. Its cloud plans are $15 a month for 100 computer-hours, $49 for 300 and $99 for 800, with model use billed by
          your provider (<Cite href={SOURCES.mausPricing}>MausBot pricing</Cite>).
        </p>
      </>
    ),
  },
  "copilotkit-openbot": {
    name: "OpenBot by CopilotKit",
    runs: "Your laptop, your cloud or Kubernetes, or OpenBot Cloud",
    price: "Free on your desktop; cloud $5 a user a month after 500 runs",
    code: "MIT app; its Intelligence services licensed separately",
    bestFor: "Companies that want their own agents in a governed workspace",
    body: (
      <>
        <p>
          OpenBot by CopilotKit is built for companies. It brings agents your engineers already wrote, through the AG-UI protocol, into
          one workspace with SSO, approvals, audit logs and deployment to AWS, Azure, Google Cloud or Kubernetes (
          <Cite href={SOURCES.openBot}>open.bot</Cite>).
        </p>
        <p>
          The app is MIT-licensed, and its memory and governance services, called CopilotKit Intelligence, need a separate license for
          production (<Cite href={SOURCES.openBotGithub}>OpenBot on GitHub</Cite>).
        </p>
        <p>
          Personal use on your desktop is free, and OpenBot Cloud is $5 a user a month after 500 completed runs. The business plan is up
          to $29 a user a month (<Cite href={SOURCES.openBotPricing}>OpenBot pricing</Cite>).
        </p>
      </>
    ),
  },
  "openbot-run": {
    name: "OpenBot (openbot.run)",
    runs: "Your computer, or a server they host",
    price: "Free for personal use; hosted server from €30 a month",
    code: "Source available, noncommercial license",
    bestFor: "Developers running many coding agents together",
    body: (
      <>
        <p>
          OpenBot (openbot.run) runs Codex, Claude Code, Gemini, Grok, Cursor and other coding agents side by side, as a team that
          hands work to each other, on your own computer (<Cite href={SOURCES.openbotRun}>openbot.run</Cite>).
        </p>
        <p>
          Its README warns that agents run with full access and no per-action confirmations after you agree at first launch (
          <Cite href={SOURCES.openbotRunGithub}>OpenBot on GitHub</Cite>). The license is PolyForm Noncommercial, so work use needs a
          license.
        </p>
        <p>
          Personal use is free. A hosted server starts at €30 a month, and work licenses start at €10 a month (
          <Cite href={SOURCES.openbotRunPricing}>OpenBot pricing</Cite>).
        </p>
      </>
    ),
  },
};
