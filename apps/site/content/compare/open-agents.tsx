import { Cite } from "@/components/compare/parts";
import { PLAN } from "@/content/pricing";
import { SOURCES } from "./sources";
import type { AltContent } from "./types";

export const OPENCLAW: AltContent = {
  heading: "OpenClaw alternatives: six options compared",
  lede: "OpenClaw is a free, open source AI assistant that runs on your own computer. These six alternatives differ on who runs the machine, how they ask before acting, and how much you set up yourself.",
  short: (
    <p>
      If you like OpenClaw but don&apos;t want an agent loose on your own machine, we recommend <strong>HeyGofer</strong>: open source
      too, and each account gets a separate computer. If you like working in a terminal, <strong>Hermes Agent</strong> is the closest
      match. If you want something hosted and don&apos;t need the code, look at <strong>Grok Bot</strong>.
    </p>
  ),
  why: (
    <>
      <p>OpenClaw is very capable, and its own docs are open about what it asks of you:</p>
      <ul>
        <li>
          You run it. It has no paid tier and no hosted service, so the machine, the updates and the uptime are yours (
          <Cite href={SOURCES.openclaw}>OpenClaw on GitHub</Cite>).
        </li>
        <li>
          Its sandbox is off by default, so tools run on the same machine as the rest of it until you change that (
          <Cite href={SOURCES.openclawSandbox}>sandboxing docs</Cite>).
        </li>
        <li>
          Its security docs say prompt injection is not a solved problem, and tell you to add tool rules, approvals and allowlists for
          anything you can&apos;t afford to lose (<Cite href={SOURCES.openclawInjection}>prompt injection docs</Cite>).
        </li>
        <li>
          Each chat app is its own setup. Telegram needs a bot token, and WhatsApp needs a QR pairing (
          <Cite href={SOURCES.openclawChannels}>channel docs</Cite>).
        </li>
      </ul>
      <p>If you enjoy that control, stay. If you would rather text an assistant and have the safety rules on from the start, read on.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer keeps what people like about OpenClaw: open code, any AI model, skills, schedules, and talking to it from iMessage,
        WhatsApp, Telegram or Slack. The difference is where it works. Each account gets its own computer, in Docker on your server or
        in the cloud, so it isn&apos;t running commands on the laptop you use every day.
      </p>
      <p>
        The asking is built in. You pick Ask, Auto or Never ask, and text it reads in an email or a web page can never widen what it is
        allowed to do. Saved passwords are filled in without the model seeing them.
      </p>
      <p>
        OpenClaw is ahead on reach: more channels, phone apps, plugins and a far larger community. HeyGofer is free to host yourself,
        and the hosted version, ${PLAN.price} a month, is on a waitlist for now.
      </p>
    </>
  ),
  choose: [
    <>
      If you want open source with a separate computer and approvals set up for you, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you live in a terminal and want an agent that improves its own skills, <strong>look at Hermes Agent</strong>.
    </>,
    <>
      If you want several bots for a team on your own server, with phone apps, <strong>look at Rakazo</strong>.
    </>,
    <>
      If you want to put Claude Code or Codex to work as bots on your laptop, <strong>look at MausBot</strong>.
    </>,
    <>
      If you want the most channels and full control of your own machine, <strong>stay with OpenClaw</strong>.
    </>,
  ],
  questions: [
    [
      "What is the best OpenClaw alternative?",
      "For a personal assistant that is open source and kept apart from your own machine, we'd pick HeyGofer, which we make. For terminal users, Hermes Agent is the closest in spirit. For a hosted product with no setup, Grok Bot or Muse.",
    ],
    [
      "Is OpenClaw safe to use?",
      "It can be, with care. Its docs give you allowlists, command approvals, a sandbox and a security audit command, and say plainly that a sandbox is off by default and that prompt injection isn't solved. Turn the sandbox on, keep the gateway off the public internet, and don't give it accounts you couldn't bear to lose.",
    ],
    [
      "Is there a hosted version of OpenClaw?",
      "Not from the project: its README says it has no hosted service. Its docs cover running it on servers from Hetzner, DigitalOcean, Railway and others, which you then look after yourself.",
    ],
    [
      "Is there a safer open source alternative to OpenClaw?",
      "HeyGofer and Rakazo both give the agent a computer of its own, and both have approval modes for actions outside the chat. No agent that reads the web is risk free, so whichever you choose, start with approvals on.",
    ],
    [
      "Can I move from OpenClaw to HeyGofer?",
      "Yes. In New bot, Templates, choose Import an agent and pick your OpenClaw folder or a zip of it. HeyGofer reads it on your device and brings over its instructions, memory, schedules and skills, and you choose which ones to keep.",
    ],
    [
      "OpenClaw or Hermes Agent: which is better?",
      "OpenClaw has more channels, more apps and a bigger community. Hermes Agent writes and improves its own skills, and has an official cloud version from $20 a month. Our OpenClaw vs Hermes Agent post goes through it.",
    ],
  ],
};

export const HERMES: AltContent = {
  heading: "Hermes Agent alternatives: six options compared",
  lede: "Hermes Agent is an open source agent from Nous Research that learns skills as it works. These six alternatives trade some of its depth for easier setup, a wider choice of apps, or a hosted service.",
  short: (
    <p>
      If you want an open source assistant that the rest of your household could use, we recommend <strong>HeyGofer</strong>. If you
      want the largest community and the most channels, look at <strong>OpenClaw</strong>. If you run a team on your own server, look at{" "}
      <strong>Rakazo</strong>.
    </p>
  ),
  why: (
    <>
      <p>Hermes Agent is a strong tool for technical people. Its docs show where it may not suit you:</p>
      <ul>
        <li>
          It is built around a terminal and a settings file. There is a desktop app and a web version too, but much of the control is
          in <code>config.yaml</code> (<Cite href={SOURCES.hermesSecurity}>security docs</Cite>).
        </li>
        <li>
          Its approvals look for dangerous commands, such as deleting files. By default a second model clears the low-risk ones and asks
          you about the uncertain ones (<Cite href={SOURCES.hermesSecurity}>security docs</Cite>).
        </li>
        <li>
          The hosted version starts at $20 a month with one cloud agent, and goes up to $200 (
          <Cite href={SOURCES.hermes}>hermesagent.com</Cite>).
        </li>
      </ul>
      <p>If you want an assistant for errands more than a tool for projects, another option may fit better.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer is closer to a person you text. You can have several gofers, each with a job, its own memory and the apps you turn on
        for it. Everything is set in the app, with no config file to learn.
      </p>
      <p>
        Its approvals cover what matters outside the terminal as well: sending mail, posting, editing a file in an app, or reaching a
        checkout page. You can allow or block an exact tool or site, and a routine gets its own limits.
      </p>
      <p>
        Hermes Agent is ahead on learning by itself, on where it can run, and on developer tools. Both are free to run on your own
        server with any model.
      </p>
    </>
  ),
  choose: [
    <>
      If you want an open source helper for errands, set up in an app, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you want the most channels and the largest community, <strong>look at OpenClaw</strong>.
    </>,
    <>
      If you want shared spaces for a team, <strong>look at Rakazo</strong>.
    </>,
    <>
      If you want a free app for personal use on your own computer, <strong>look at Dusk Bot</strong>.
    </>,
    <>
      If you want an agent that writes and refines its own skills, <strong>stay with Hermes Agent</strong>.
    </>,
  ],
  questions: [
    [
      "What is the best alternative to Hermes Agent?",
      "It depends on why you're leaving. For simpler setup and an assistant you text, HeyGofer, which we make. For more channels and plugins, OpenClaw. For a team server, Rakazo.",
    ],
    [
      "Is Hermes Agent free?",
      "Yes, if you run it yourself: it is open source under the MIT license, and you pay only for models and any server. Nous Research also sells hosted plans at $20, $100 and $200 a month.",
    ],
    [
      "Can I move from Hermes Agent to HeyGofer?",
      "Yes. In New bot, Templates, choose Import an agent and pick your Hermes folder or a zip of it. Its instructions, memory, schedules and skills come over, and you choose which ones to keep.",
    ],
    [
      "Does Hermes Agent have a mobile app?",
      "Yes. Its site announces Hermes Mobile for iOS and Android. HeyGofer has no phone app of its own; you text it from a chat app or add the web app to your home screen.",
    ],
    [
      "Which alternatives to Hermes Agent are open source?",
      "HeyGofer (AGPL-3.0), OpenClaw (MIT), Rakazo and MausBot (both Apache-2.0). Dusk Bot publishes its source under a noncommercial license, and Grok Bot's code isn't published.",
    ],
  ],
};

export const COWORK: AltContent = {
  heading: "Claude Cowork alternatives, open source ones first",
  lede: "Claude Cowork hands whole tasks to Claude on your files and apps. These six alternatives are for people who want open code, another AI model, a free option, or an agent they can text.",
  short: (
    <p>
      If you want an open source agent that can still use Claude, we recommend <strong>HeyGofer</strong>: connect your own Claude
      account or any other provider. If you want something that works on your own computer, look at <strong>OpenClaw</strong>. If you
      already pay for ChatGPT, try <strong>ChatGPT dots</strong>.
    </p>
  ),
  why: (
    <>
      <p>Cowork is good at documents. These are the reasons people look around:</p>
      <ul>
        <li>
          It is being folded into Claude. Anthropic&apos;s page now says &ldquo;Claude Cowork is now just Claude&rdquo; (
          <Cite href={SOURCES.cowork}>Claude Cowork page</Cite>).
        </li>
        <li>
          It needs a paid plan and shares that plan&apos;s usage limits (<Cite href={SOURCES.claudePricing}>Claude pricing</Cite>).
        </li>
        <li>It runs on Claude models only, and the code isn&apos;t published.</li>
        <li>
          Its page lists web, desktop and mobile, with no mention of WhatsApp, Telegram or iMessage (
          <Cite href={SOURCES.cowork}>Claude Cowork page</Cite>).
        </li>
      </ul>
      <p>If your work is mostly folders of documents and you like Claude, it is hard to beat. The options below suit other jobs.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer is built for errands across websites and apps. Each account has its own cloud computer where a gofer signs in to sites,
        fills in forms and keeps files, and you talk to it from a chat app on your phone.
      </p>
      <p>
        It runs on your own AI account, so you can keep using Claude, or switch to GPT, Gemini or a local model for some gofers. The code
        is open, and you can host it for free.
      </p>
      <p>
        Cowork is ahead on office files. It edits spreadsheets and decks in your own folders and has a large set of plugins. HeyGofer
        keeps files on the gofer&apos;s computer, or in apps you connect such as Google Drive.
      </p>
    </>
  ),
  choose: [
    <>
      If you want open source, your choice of model and an agent you can text, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you want an open source agent on your own computer and files, <strong>look at OpenClaw</strong>.
    </>,
    <>
      If you want to run Claude Code as a team of bots, <strong>look at MausBot</strong>.
    </>,
    <>
      If you want finished research, slides or a website from one brief, <strong>look at Manus</strong>.
    </>,
    <>
      If you work in folders of documents all day, <strong>stay with Claude</strong>.
    </>,
  ],
  questions: [
    [
      "Is there an open source alternative to Claude Cowork?",
      "Yes. HeyGofer, OpenClaw, Rakazo and MausBot are all open source, and all of them can use a Claude account or API key. OpenClaw and MausBot run on your own computer; HeyGofer and Rakazo give the agent a computer of its own.",
    ],
    [
      "Is there a free alternative to Claude Cowork?",
      "The open source ones are free to run, and you pay your AI provider for the model. Manus has a free plan with 300 credits a day. HeyGofer is free on your own server.",
    ],
    [
      "Can I use Claude with HeyGofer?",
      "Yes. Connect a Claude subscription or an Anthropic API key in Settings, AI providers. You can give each gofer a different model.",
    ],
    [
      "Does Claude Cowork still exist?",
      "The features do. In December 2026 Anthropic's page said Cowork is becoming part of Claude, starting with the Pro, Max and Ultra plans, with other plans to follow.",
    ],
  ],
};
