import type { Post } from "@/content/blog";

export const AGENT_POSTS: readonly Post[] = [
  {
    slug: "openclaw-vs-hermes-agent",
    title: "OpenClaw vs Hermes Agent: which should you run?",
    date: "2026-12-18",
    description: "OpenClaw vs Hermes Agent compared from their own docs: setup, chat apps, safety defaults, learning, hosting and cost, and who each one suits.",
    body: `
**The short answer:** choose OpenClaw if you want one assistant in every chat app you own, with phone and desktop apps and
the biggest community. Choose Hermes Agent if you want an agent that writes its own skills, or an official cloud version.
Both are free, open source under the MIT license, and work with almost any AI model.

We make HeyGofer, another open source agent, so we compete with both. This comparison comes from each project's own site,
docs and GitHub page, read on 18 December 2026. We haven't run benchmarks.

## Side by side

| | OpenClaw | Hermes Agent |
| --- | --- | --- |
| Made by | OpenClaw Foundation, a nonprofit | Nous Research |
| License | MIT | MIT |
| GitHub stars | About 396,000 | About 274,000 |
| Runs on | Your computer or server | Your computer or server, or Nous's cloud |
| Official hosting | None | From $20 a month |
| Phone apps | iOS and Android | iOS and Android |
| Known for | Reach: 25 or so chat channels | Writing and improving its own skills |

## Which is easier to set up?

They are close. Both install with one command on macOS, Linux and Windows, and both have a desktop app.
[OpenClaw's installer](https://github.com/openclaw/openclaw) starts a setup wizard that checks your model works.
[Hermes](https://hermesagent.com) has one thing OpenClaw doesn't: a hosted version you can open in a browser with nothing to
install.

## Which has more chat apps?

OpenClaw, though not by much. It [lists](https://docs.openclaw.ai/channels) Discord, iMessage, Slack, Teams, Telegram, WhatsApp
and more than 20 others. Hermes [covers](https://hermesagent.com/docs/user-guide/messaging) Telegram, Discord, Slack, WhatsApp,
Signal, email, SMS, Teams and iMessage, among others. If you use one or two common apps, this won't decide it.

## Which is safer by default?

Read this part twice, because both run commands on a real machine.

OpenClaw's [sandbox is off by default](https://docs.openclaw.ai/gateway/sandboxing), so its tools run on the host until you
change that. It has a built-in security audit command and long, honest docs on
[prompt injection](https://docs.openclaw.ai/gateway/security/prompt-injection).

Hermes [checks each command](https://hermesagent.com/docs/user-guide/security) against a list of dangerous patterns. By default a
second model clears the low-risk ones, refuses the dangerous ones and asks you about the rest. Its container backends are also
something you choose.

Whichever you pick, run it on a machine or server that doesn't hold your whole life, and turn the sandbox on.

## Which one learns?

Hermes is built around this. It writes a skill after a hard task, improves it in use, and searches its own past chats. OpenClaw
has memory and a large library of skills, and people mostly add those themselves.

## What do they cost?

The software is free. You pay for the AI model, and for a server if you use one. Hermes also sells plans at $20, $100 and $200 a
month, which include model use and one cloud agent.

## Who should choose which?

- **You want one assistant in every app, with the most plugins:** OpenClaw.
- **You want it to get better at your recurring work:** Hermes Agent.
- **You want official hosting:** Hermes Agent.
- **You want an open source agent that stays off your own machine:** that is why we built [HeyGofer](/). Each account gets its own
  computer, and it can import an OpenClaw or Hermes folder, so trying it doesn't mean starting again.

More options are on our [OpenClaw alternatives](/alternatives/openclaw) and
[Hermes Agent alternatives](/alternatives/hermes-agent) pages.
`,
  },
  {
    slug: "grok-bot-vs-muse-vs-dots",
    title: "Grok Bot vs Muse vs dots: which AI agent?",
    date: "2026-12-18",
    description: "Grok Bot vs Meta's Muse vs ChatGPT dots, compared from each company's own pages: price, countries, chat apps, models, payments and who each suits.",
    body: `
**The short answer:** Muse if you are in the US and want a free agent for your own life. Dots if you already pay for ChatGPT. Grok
Bot if you want several bots working with a team in Slack or Teams.

All three are hosted agents with their own cloud computer. They differ on price, on where you can use them, and on who they are
for. We make HeyGofer, an open source agent, so weigh our view with that in mind. The facts come from each company's pages, read
on 18 December 2026.

## Side by side

| | Grok Bot | Muse | ChatGPT dots |
| --- | --- | --- | --- |
| Made by | The company behind Grok | Meta | OpenAI |
| Price | From $30 a month | Free for most uses | Included from ChatGPT Plus |
| Countries | No limit stated | US launch | Worldwide |
| How many agents | Several, each with a job | One | One to start |
| Chat apps | Slack, Teams and X | WhatsApp | Slack and Teams |
| AI model | Chosen for you | Meta's Muse Spark | OpenAI's models |
| Code published | No | No | No |

## Which is cheapest?

Muse. Meta says it is [free for most of what people need](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/),
with paid plans for more. Dots [come with](https://openai.com/index/introducing-dots/) ChatGPT Plus, Pro and Business, so they cost
nothing extra if you already pay. Grok Bot needs at least the [$30 Premium plan](https://grok.com/pricing), and shares that plan's
weekly usage.

## Which is best for personal errands?

Muse is aimed squarely at this. It books, shops and negotiates, and pays through Stripe's Link with a one-time card. Dots can do
personal errands too, though OpenAI's examples are mostly about work.

## Which is best for work?

Grok Bot, if your team is in Slack or Teams. You give each bot a job, they hand work to each other, and they can
[join your meetings](https://grok.com/product/bot). Dots suit one person's work, and they are strong at code through Codex.

## Can you choose the AI model?

Not with any of them. Grok Bot's [FAQ](https://docs.grok.com/grok-bot/faq) says it picks a model for each task and doesn't show
which. Muse uses Meta's own, and dots use OpenAI's.

## How do they ask before acting?

All three stop before sensitive steps. Muse asks before it sends an email or buys something, and keeps a full list of what it did.
Dots let you write rules that allow, block or require approval. Grok Bot asks depending on the tool and the risk, and takes your
own "ask first" rules.

## What if you want to own it?

None of the three can run on your own server, and none publishes its code. If that matters, look at the
[open source agents](/blog/best-open-source-ai-agents), or at [HeyGofer](/), which has the same kind of cloud computer, works with
any model, and answers in iMessage, WhatsApp, Telegram and Slack.

See also: [Grok Bot alternatives](/alternatives/grok-bot), [Muse alternatives](/alternatives/muse) and
[dots alternatives](/alternatives/chatgpt-dots).
`,
  },
  {
    slug: "what-is-grok-bot",
    title: "What is Grok Bot? Price, computer and limits",
    date: "2026-12-18",
    description: "What Grok Bot is and how it works: what it costs, the cloud computer its bots share, where you can use it, what it can't do, and open alternatives.",
    body: `
Grok Bot is a hosted service that gives you AI "bots" that do work for you. Each bot has a name, a job and a memory, and they share
a cloud computer where they browse, sign in to sites and use your apps. It launched in beta in August 2026 and comes with paid Grok
and X plans.

We make HeyGofer, an open source alternative. The facts below come from Grok Bot's own pages, read on 18 December 2026.

## What is Grok Bot used for?

Its [product page](https://grok.com/product/bot) shows bots that work a support queue, match invoices to purchase orders, prepare
sales quotes, look for job candidates and brief you each morning. You can give a bot a job in plain words, show it a task once, or
start from a ready-made bot.

## How much does Grok Bot cost?

There is no separate subscription. Grok Bot is [included](https://grok.com/pricing) in three plans:

- **Premium:** $30 a month
- **Super:** $100 a month
- **Ultra:** $200 a month

The Free and $8 Plus plans don't include it. Bots draw from the same weekly usage as the rest of Grok, and prepaid credit covers
anything past that.

## Is there a free trial?

For some accounts. If the app offers one, it is a usage credit with a seven-day window, and it doesn't turn into a paid plan. A
trial started through Apple's App Store is different: that one does become a paid subscription unless you cancel.

## What is the Grok Bot computer?

One cloud computer per person, shared by all your bots. It has a browser, a command line and files, and it keeps working when your
laptop is closed. Each bot gets its own screen on it.

Because the bots share files and sign-ins, the [docs](https://docs.grok.com/grok-bot/faq) warn against using separate bots as a
security boundary. If one bot shouldn't see something, don't put it on the computer.

## Where can you use it?

On macOS, Windows, Linux, iPhone, iPad and Android, and in X Chat. Team bots also work in Slack and Teams. You can't chat with it
from WhatsApp, Telegram or iMessage.

## What can't Grok Bot do?

- **Let you pick the AI model.** It chooses one for each task and doesn't show which.
- **Run on your own server.** It runs on the company's computers only, and the code isn't published.
- **Get past every website.** Some sites block cloud computers or ask for a CAPTCHA. The bot hands you that step.

## Grok Bot or Grok?

Grok is the chat assistant: you ask, it answers. Grok Bot is the one that goes and does it, and keeps going after you leave.

## What are the alternatives?

If you want open code, another model or a lower price, see our list of
[Grok Bot alternatives](/alternatives/grok-bot), or the full [Grok Bot vs HeyGofer](/vs/grok-bot) comparison. If you are choosing
between the big hosted ones, read [Grok Bot vs Muse vs dots](/blog/grok-bot-vs-muse-vs-dots).
`,
  },
  {
    slug: "best-open-source-ai-agents",
    title: "Best open source AI agents for personal use",
    date: "2026-12-18",
    description: "Five open source AI agents you can run yourself, compared: OpenClaw, Hermes Agent, Rakazo, MausBot and HeyGofer, with licenses and who each suits.",
    body: `
Five open source agents are worth your time if you want a personal assistant you can run yourself. Here is who each one is for:

1. **OpenClaw:** one assistant in every chat app, on your own computer
2. **Hermes Agent:** an agent that writes its own skills
3. **MausBot:** Claude Code and Codex as a team on your laptop
4. **Rakazo:** a team of bots on your own server
5. **HeyGofer:** an agent you text, kept on a computer of its own

We make the last one, so we put it last and left the order otherwise by GitHub stars. Facts come from each project's own pages, read
between 11 and 18 December 2026. We didn't run benchmarks.

## What counts as open source here

The license has to let you use it for work, change it and share it. Two popular agents,
[Dusk Bot](/vs/dusk-bot) and [OpenBot at openbot.run](/vs/openbot-run), publish their source under a noncommercial license, so they
aren't on the list. They are still free for personal use.

| Agent | License | Runs on | Official hosting |
| --- | --- | --- | --- |
| OpenClaw | MIT | Your computer or server | None |
| Hermes Agent | MIT | Your computer or server | From $20 a month |
| MausBot | Apache-2.0 | Your computer or server | From $15 a month |
| Rakazo | Apache-2.0 | Your server or computer | From $15 a month |
| HeyGofer | AGPL-3.0 | Your server | Waitlist, $10 a month |

## 1. OpenClaw

[OpenClaw](https://github.com/openclaw/openclaw) is the largest project here. It runs on your own computer and answers in Discord,
iMessage, Slack, Teams, Telegram, WhatsApp and many more. Choose it if you like tinkering. Its sandbox is off until you turn it on,
so do that first.

## 2. Hermes Agent

[Hermes Agent](https://github.com/NousResearch/hermes-agent) saves what it learns as skills and improves them. It suits developers,
and runs happily on a small server. Our [comparison with OpenClaw](/blog/openclaw-vs-hermes-agent) goes deeper.

## 3. MausBot

[MausBot](https://mausbot.com) turns the coding agents you already have into named bots with jobs. Choose it if you already pay for
Claude or ChatGPT and your computer stays on.

## 4. Rakazo

[Rakazo](https://rakazo.com) gives each team a shared computer for its bots, with phone apps, calls and meetings. Choose it if
several people will use it. We compare it with ours in [Rakazo vs HeyGofer](/vs/rakazo).

## 5. HeyGofer

[HeyGofer](/) is an agent you text from iMessage, WhatsApp, Telegram or Slack. It works on a separate computer, in Docker on your
server or in the cloud, and you choose how often it asks before it acts. It has no phone app and no team accounts.
[Self-hosting](/self-host) takes one command.

## How to choose

- **Where should it run?** On your laptop, it can use your files and stops when the lid closes. On a server, it keeps going.
- **What could go wrong?** Any agent that reads the web can be tricked. Prefer one that asks before it acts, and give it only the
  accounts it needs.
- **Will you change the code?** MIT and Apache let you keep your changes private. The AGPL asks you to share them if you run the
  changed version as a service for others.
- **What does it really cost?** The software is free. The model is billed by your AI provider, so start with a cheap one.
`,
  },
  {
    slug: "best-personal-ai-agents",
    title: "Best personal AI agents in 2026, compared",
    date: "2026-12-18",
    description: "Seven personal AI agents compared for 2026: Muse, ChatGPT dots, Grok Bot, Poke, OpenClaw, Hermes Agent and HeyGofer, by price and what each is best at.",
    body: `
A personal AI agent does things for you: it books, fills in, replies and keeps watch, with your permission. Seven are worth
comparing at the end of 2026.

- **Best free one in the US:** Muse
- **Best if you pay for ChatGPT:** dots
- **Best for a team in Slack or Teams:** Grok Bot
- **Easiest to start, by text:** Poke
- **Best on your own computer:** OpenClaw
- **Best for developers:** Hermes Agent
- **Best open source one to text:** HeyGofer, which we make

These are our picks from reading each product's own pages on 18 December 2026, not from a lab test. We have a stake in the last one.

| Agent | Price to start | Where you talk to it | Choose your own model |
| --- | --- | --- | --- |
| Muse | Free | Its app, WhatsApp | No |
| ChatGPT dots | ChatGPT Plus | ChatGPT, Slack, Teams | No |
| Grok Bot | $30 a month | Its app, X, Slack, Teams | No |
| Poke | Free | Apple Messages, WhatsApp, Telegram | No |
| OpenClaw | Free, self-run | 25 or so chat apps | Yes |
| Hermes Agent | Free, self-run | Most chat apps | Yes |
| HeyGofer | Free, self-run | iMessage, WhatsApp, Telegram, Slack and more | Yes |

## Muse

[Muse](https://muse.ai) is Meta's agent. It has its own cloud computer, can pay with a one-time card, and asks before it sends or
buys. It launched in the US. Outside it, or if you would rather not use Meta, see the [Muse alternatives](/alternatives/muse).

## ChatGPT dots

A [dot](https://openai.com/index/introducing-dots/) lives in ChatGPT and works in the background on things you care about. It is
included from the Plus plan, worldwide. It is the natural first try for anyone already paying for ChatGPT.

## Grok Bot

[Grok Bot](https://grok.com/product/bot) gives you several bots with separate jobs, and they work best alongside a team. If you are
curious, start with [what Grok Bot is](/blog/what-is-grok-bot).

## Poke

[Poke](https://poke.com) is a contact in your phone. Text it for reminders, email and quick jobs. Most of it is free, and the
next step up is $19 a month.

## OpenClaw and Hermes Agent

Both are free, open source and run on your own machine. [OpenClaw](https://openclaw.ai) has the reach, and
[Hermes Agent](https://hermesagent.com) has the learning. Expect to spend an evening on setup. We compare them
[side by side](/blog/openclaw-vs-hermes-agent).

## HeyGofer

[HeyGofer](/) sits between the two groups. You text it like Poke, it has its own computer like Muse, and the code is open like
OpenClaw's. You bring an AI account and, for now, a server: the hosted version is on a waitlist.

## Before you hand over the keys

- Start with one errand and keep approvals on.
- Give it the fewest accounts that get the job done.
- Check what it did after the first week, then decide what it may do alone.
- Find out how to leave: can you take its memory and files with you?
`,
  },
];
