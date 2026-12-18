import { Cite } from "@/components/compare/parts";
import type { AlternativeSlug } from "./registry";
import { SOURCES } from "./sources";
import type { Listing } from "./types";

export const MORE_LISTINGS: Record<AlternativeSlug, Listing> = {
  openclaw: {
    name: "OpenClaw",
    runs: "Your own computer or server",
    price: "Free; you pay for models and any server",
    code: "Open source, MIT",
    bestFor: "Technical people who want full control on their own machine",
    body: (
      <>
        <p>
          OpenClaw is the biggest open source personal agent, with more than 396,000 stars on GitHub. It runs on your own computer and
          answers in Discord, iMessage, Slack, Teams, Telegram, WhatsApp and more than 20 other channels (
          <Cite href={SOURCES.openclaw}>OpenClaw on GitHub</Cite>).
        </p>
        <p>
          It has apps for macOS, Windows, Linux, iOS and Android, and takes Claude, ChatGPT or a local model. There is no paid tier and
          no hosted service, so keeping it running is your job. Its sandbox is off until you turn it on (
          <Cite href={SOURCES.openclawSandbox}>sandboxing docs</Cite>).
        </p>
      </>
    ),
  },
  "hermes-agent": {
    name: "Hermes Agent",
    runs: "Your own computer or server, or Nous Research's cloud",
    price: "Free to run yourself; cloud plans from $20 a month",
    code: "Open source, MIT",
    bestFor: "Developers who want an agent that writes its own skills",
    body: (
      <>
        <p>
          Hermes Agent, from Nous Research, writes a skill after it solves something hard and improves that skill as it goes. It works
          from a terminal, a desktop app, the web and phone apps, and answers in Telegram, Discord, Slack, WhatsApp and Signal (
          <Cite href={SOURCES.hermesGithub}>Hermes Agent on GitHub</Cite>).
        </p>
        <p>
          You can run it on your laptop or a $5 server with any model. Nous also hosts it: Plus is $20 a month with one cloud agent, and
          plans go up to $200 (<Cite href={SOURCES.hermes}>hermesagent.com</Cite>).
        </p>
      </>
    ),
  },
  muse: {
    name: "Muse",
    runs: "Meta's cloud",
    price: "Free for most uses; subscriptions for more",
    code: "Not published",
    bestFor: "People in the US who want a free, polished agent",
    body: (
      <>
        <p>
          Muse is Meta&apos;s personal agent. Everyone gets a cloud computer with a browser, and you talk to it in its app or in
          WhatsApp. It asks before it sends an email or buys something, and keeps a list of everything it has done (
          <Cite href={SOURCES.muse}>muse.ai</Cite>).
        </p>
        <p>
          It can pay through Stripe&apos;s Link, with a one-time card. Meta launched it in the US, free for most of what people need (
          <Cite href={SOURCES.museLaunch}>Meta&apos;s announcement</Cite>). Every lists paid plans at $20 and $100 a month (
          <Cite href={SOURCES.every}>Every&apos;s comparison</Cite>). It runs on Meta&apos;s own model.
        </p>
      </>
    ),
  },
  "chatgpt-dots": {
    name: "ChatGPT dots",
    runs: "OpenAI's cloud, and your laptop if you allow it",
    price: "Included in ChatGPT Plus, Pro and Business",
    code: "Not published",
    bestFor: "People who already pay for ChatGPT",
    body: (
      <>
        <p>
          A dot is an always-on agent inside ChatGPT with its own cloud computer. OpenAI says it connects to over 4,000 apps and takes
          voice calls, and since 14 December 2026 it comes with ChatGPT Plus, Pro and Business plans worldwide (
          <Cite href={SOURCES.dots}>OpenAI&apos;s announcement</Cite>).
        </p>
        <p>
          You reach it in ChatGPT, Slack and Teams. Your own rules can allow, block or require approval for an action. It runs on
          OpenAI&apos;s models only.
        </p>
      </>
    ),
  },
  manus: {
    name: "Manus",
    runs: "Manus's cloud",
    price: "Free with 300 credits a day; from $20 a month",
    code: "Not published",
    bestFor: "One-off projects such as research, slides and websites",
    body: (
      <>
        <p>
          Manus takes a brief and comes back with the finished thing: a report, a slide deck, a website or a video. It works in a
          virtual computer with internet access and files that persist (<Cite href={SOURCES.manusDocs}>Manus docs</Cite>).
        </p>
        <p>
          The free plan has 300 credits a day. Pro is $20 a month for 4,000 credits and Max is $200 for 40,000 (
          <Cite href={SOURCES.manusPricing}>Manus pricing</Cite>). How many credits a task uses depends on how complex it is.
        </p>
      </>
    ),
  },
  lindy: {
    name: "Lindy",
    runs: "Lindy's cloud",
    price: "$50 of trial credit, then from $49.99 a user a month",
    code: "Not published",
    bestFor: "Small businesses that want phone calls and meetings covered",
    body: (
      <>
        <p>
          Lindy is sold as an AI employee. It works in Slack, email, iMessage and your calendar, takes meeting notes, makes phone calls,
          and lists over 3,000 integrations (<Cite href={SOURCES.lindy}>lindy.ai</Cite>).
        </p>
        <p>
          Anything with an effect outside waits for your OK until you trust it with that job. It costs $49.99 a month for each active
          user, with 5,000 credits each (<Cite href={SOURCES.lindyPricing}>Lindy pricing</Cite>).
        </p>
      </>
    ),
  },
  "claude-cowork": {
    name: "Claude Cowork",
    runs: "Your computer and Anthropic's cloud",
    price: "Included in paid Claude plans",
    code: "Not published",
    bestFor: "Work on documents and folders on your own computer",
    body: (
      <>
        <p>
          Claude Cowork works in folders you choose, and hands back spreadsheets, decks and reports. It has a browser of its own, runs
          scheduled tasks, and carries on with your laptop closed (<Cite href={SOURCES.cowork}>Claude Cowork page</Cite>).
        </p>
        <p>
          Anthropic has started folding it into Claude itself, so the name is going away. It needs a paid Claude plan and runs on Claude
          models (<Cite href={SOURCES.claudePricing}>Claude pricing</Cite>).
        </p>
      </>
    ),
  },
  "perplexity-computer": {
    name: "Perplexity Computer",
    runs: "Perplexity's cloud, or supported NVIDIA hardware",
    price: "Paid Perplexity plans, plus credits",
    code: "Not published",
    bestFor: "Research that ends in a report or a deck",
    body: (
      <>
        <p>
          Computer is the part of Perplexity that does the work after the search: it writes documents, builds slides, sends email and
          runs jobs on a schedule, with several agents at once (
          <Cite href={SOURCES.perplexityComputer}>Perplexity help center</Cite>).
        </p>
        <p>
          Tasks use credits. Max subscribers get 10,000 a month, and Pro has no monthly credits, only a one-time bonus. If the credits
          run out, the task pauses until there are more.
        </p>
      </>
    ),
  },
  poke: {
    name: "Poke",
    runs: "Poke's cloud",
    price: "Free; Pro $19 and Ultra $199 a month",
    code: "Not published",
    bestFor: "Reminders and email help in your text messages",
    body: (
      <>
        <p>
          Poke lives in your texts: Apple Messages, WhatsApp or Telegram. It watches your Gmail or Outlook, sets reminders and messages
          you first when something matters (<Cite href={SOURCES.poke}>poke.com</Cite>).
        </p>
        <p>
          Most of it is free. Pro is $19 a month, and Ultra is $199 and includes Poke Human, where a real person makes the phone call or
          the reservation for you (<Cite href={SOURCES.pokeFaq}>Poke FAQ</Cite>).
        </p>
      </>
    ),
  },
};
