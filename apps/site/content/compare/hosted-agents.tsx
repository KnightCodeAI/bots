import { Cite } from "@/components/compare/parts";
import { PLAN } from "@/content/pricing";
import { SOURCES } from "./sources";
import type { AltContent } from "./types";

export const MUSE: AltContent = {
  heading: "Meta Muse alternatives: six personal AI agents compared",
  lede: "Muse is Meta's personal AI agent. It is free for most uses and launched in the US. These six alternatives are open source, available in more places, or use other AI models.",
  short: (
    <p>
      If you would rather not hand your inbox to Meta, we recommend <strong>HeyGofer</strong>: open source, on your own server if you
      like, with the AI model you choose. If you pay for ChatGPT, <strong>ChatGPT dots</strong> is the closest match. If you just want
      a free assistant in your texts, look at <strong>Poke</strong>.
    </p>
  ),
  why: (
    <>
      <p>Muse is polished and mostly free, so the reasons to look elsewhere are about where it runs and who runs it:</p>
      <ul>
        <li>
          Meta launched it in the US. Its announcement names no other country (
          <Cite href={SOURCES.museLaunch}>Meta&apos;s announcement</Cite>).
        </li>
        <li>
          It runs on Meta&apos;s cloud and Meta&apos;s Muse Spark model. You can opt out of having your chats used for training, and Meta
          says it doesn&apos;t share them with its ad systems (<Cite href={SOURCES.museLaunch}>Meta&apos;s announcement</Cite>).
        </li>
        <li>We found no published source and no version you can run yourself.</li>
        <li>
          Outside its own app, the one chat app it names is WhatsApp (<Cite href={SOURCES.muse}>muse.ai</Cite>).
        </li>
      </ul>
      <p>If you are in the US, trust Meta with the data and want something free today, Muse is a fair choice.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer does the same kind of errands: it has a cloud computer, signs in to sites, fills in forms, remembers what you like and
        asks before it sends or books. You can read the code that does it, and run the whole thing on your own server.
      </p>
      <p>
        You bring the AI model, from Claude or GPT to one on your own machine. You can text it from iMessage, Telegram and Slack as well
        as WhatsApp, and you can have several gofers with separate jobs and memories.
      </p>
      <p>
        Muse is ahead on ease and on payments. It has phone and desktop apps, and can pay with a one-time card. HeyGofer needs your own
        AI account, and leaves the payment step to you.
      </p>
    </>
  ),
  choose: [
    <>
      If you want open code, your own server or your own model, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you already pay for ChatGPT, <strong>look at ChatGPT dots</strong>.
    </>,
    <>
      If your company works in Slack or Teams, <strong>look at Grok Bot</strong>.
    </>,
    <>
      If you mainly want reminders and email help by text, <strong>look at Poke</strong>.
    </>,
    <>
      If you want a free agent with checkout built in and live in the US, <strong>stay with Muse</strong>.
    </>,
  ],
  questions: [
    [
      "Is there an open source alternative to Muse?",
      "Yes. HeyGofer, Rakazo, OpenClaw and Hermes Agent are open source personal agents you can run yourself. HeyGofer and Rakazo give the agent its own computer, which is the closest to how Muse works.",
    ],
    [
      "Is there a Muse alternative outside the US?",
      "ChatGPT dots are available worldwide on paid ChatGPT plans, and Poke is listed as available worldwide. Open source agents such as HeyGofer and OpenClaw run anywhere you have a server and an AI account.",
    ],
    [
      "Is Muse free?",
      "Meta says it is free for most of what people need, with subscriptions for people who want more. Every's comparison lists those at $20 and $100 a month.",
    ],
    [
      "Is there a Muse alternative that uses Claude?",
      "HeyGofer, OpenClaw, Hermes Agent and Rakazo all work with Claude. Muse uses Meta's own model, and we found no way to change it.",
    ],
  ],
};

export const DOTS: AltContent = {
  heading: "Alternatives to ChatGPT dots and ChatGPT agent",
  lede: "Dots are OpenAI's always-on agents inside ChatGPT. These six alternatives are for people who want open source code, another AI model, a free option or their own chat apps.",
  short: (
    <p>
      If you want something like a dot that you own, we recommend <strong>HeyGofer</strong>: open source, with its own computer, on GPT
      or any other model. If you want free and hosted, look at <strong>Muse</strong> in the US. For a team in Slack, look at{" "}
      <strong>Grok Bot</strong>.
    </p>
  ),
  why: (
    <>
      <p>Dots come with a ChatGPT plan you may already have. The reasons to look further:</p>
      <ul>
        <li>
          They need ChatGPT Plus, Pro or a Business plan (<Cite href={SOURCES.dots}>OpenAI&apos;s announcement</Cite>). The Free and Go
          plans don&apos;t list them.
        </li>
        <li>They run on OpenAI&apos;s models, in OpenAI&apos;s cloud, and the code isn&apos;t published.</li>
        <li>
          You reach a dot in ChatGPT, Slack and Teams. OpenAI&apos;s announcement said texting was coming soon (
          <Cite href={SOURCES.dots}>OpenAI&apos;s announcement</Cite>).
        </li>
        <li>You start with one. OpenAI says adding more dots comes later.</li>
      </ul>
      <p>If ChatGPT is where you already work, try your dot before anything on this page.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        A gofer and a dot have the same shape: an agent with a cloud computer, a browser, your apps, a memory, and rules about when to
        ask. HeyGofer&apos;s code is open, so you can check those rules, and you can run it on your own server.
      </p>
      <p>
        You can keep GPT as the model by connecting your own OpenAI account, or give each gofer a different one. You can have several
        gofers from the first day, and text them from iMessage, WhatsApp, Telegram or Slack.
      </p>
      <p>
        Dots are ahead on polish, live voice in the phone app, and built-in coding with Codex. There is also nothing to set up if you
        already have a plan.
      </p>
    </>
  ),
  choose: [
    <>
      If you want an open source agent on the model you choose, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you want a free hosted agent and live in the US, <strong>look at Muse</strong>.
    </>,
    <>
      If you work in folders of documents with Claude, <strong>look at Claude Cowork</strong>.
    </>,
    <>
      If you want an agent on your own computer, <strong>look at OpenClaw</strong>.
    </>,
    <>
      If you already live in ChatGPT, <strong>stay with your dot</strong>.
    </>,
  ],
  questions: [
    [
      "Is there an open source alternative to ChatGPT agent?",
      "Yes. HeyGofer, Rakazo, OpenClaw and Hermes Agent are open source and can run on OpenAI models with your own account. HeyGofer and Rakazo each give the agent a computer with a browser, which is how ChatGPT's agent works too.",
    ],
    [
      "Is there a free alternative to ChatGPT agent mode?",
      "Muse is free for most uses in the US, and Manus has a free plan with 300 credits a day. HeyGofer and the other open source agents are free to run, and you pay your AI provider for the model.",
    ],
    [
      "What is the difference between dots and Grok Bot?",
      "Both are hosted agents with a cloud computer. Dots live in ChatGPT and start with one agent per person. Grok Bot gives you several named bots, joins meetings, and works as a teammate in Slack and Teams. Grok Bot starts at $30 a month.",
    ],
    [
      "Can I use my ChatGPT subscription with HeyGofer?",
      "Yes. Connect your ChatGPT account or an OpenAI API key in Settings, AI providers, and your gofers run on it.",
    ],
  ],
};

export const MANUS: AltContent = {
  heading: "Manus AI alternatives: open source and free options",
  lede: "Manus turns a brief into a finished report, deck or website, and charges in credits. These six alternatives are open source, cheaper to run every day, or better at ongoing errands.",
  short: (
    <p>
      If you want a Manus you can host yourself, we recommend <strong>HeyGofer</strong> for errands and ongoing work, or{" "}
      <strong>OpenClaw</strong> for an agent on your own computer. If you mainly want research reports, look at{" "}
      <strong>Perplexity Computer</strong>.
    </p>
  ),
  why: (
    <>
      <p>Manus is strong at one-off projects. People look around for three main reasons:</p>
      <ul>
        <li>
          Credits. Pro is $20 a month for 4,000 credits, and how many a task takes depends on how complex it is (
          <Cite href={SOURCES.manusPricing}>Manus pricing</Cite>).
        </li>
        <li>
          The free plan stops at 300 credits a day, three tasks at once and two automations (
          <Cite href={SOURCES.manusPricing}>Manus pricing</Cite>).
        </li>
        <li>It runs in Manus&apos;s cloud. We found no published source and no version to host yourself.</li>
      </ul>
      <p>If you need a polished website or deck a few times a month, Manus may still be the better deal.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        Like Manus, HeyGofer works on a virtual computer with a browser, files and a terminal. Manus is aimed at projects. HeyGofer is
        aimed at the work that keeps coming back: your inbox, bookings, supplier portals and the Monday report.
      </p>
      <p>
        There are no credits for thinking. It runs on your own AI account at your provider&apos;s price. The hosted plan will be $
        {PLAN.price} a month with {PLAN.includedHours} hours of computer time, and running it on your own server is free.
      </p>
      <p>
        Manus is ahead on finished media: slides, websites, images and video, with designs ready to publish. HeyGofer can build a page or
        a simple deck, and that is not its main job.
      </p>
    </>
  ),
  choose: [
    <>
      If you want open source and everyday errands, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you want an open source agent on your own computer, <strong>look at OpenClaw</strong>.
    </>,
    <>
      If you want cited research turned into a deck, <strong>look at Perplexity Computer</strong>.
    </>,
    <>
      If your files live in folders on your laptop, <strong>look at Claude Cowork</strong>.
    </>,
    <>
      If you want websites, video and slides from one prompt, <strong>stay with Manus</strong>.
    </>,
  ],
  questions: [
    [
      "Is there an open source alternative to Manus?",
      "Yes. HeyGofer, Rakazo, OpenClaw and Hermes Agent are all open source agents that can browse and use files. HeyGofer and Rakazo give the agent its own virtual computer, as Manus does.",
    ],
    [
      "Is there a free alternative to Manus?",
      "The open source agents are free to run, and you pay your AI provider. You can point HeyGofer at a model on your own machine, such as one in Ollama, and then there is no model bill either, though small models handle websites less well.",
    ],
    [
      "Can I self-host Manus?",
      "We found no self-hosted version. If you need one, HeyGofer installs on a Linux server with one command, and runs its computers in Docker or on E2B.",
    ],
    [
      "What is the difference between Manus and Grok Bot?",
      "Manus takes a project and returns a finished file or site. Grok Bot gives you several named bots that keep working day to day, in their own app, Slack and Teams.",
    ],
  ],
};

export const LINDY: AltContent = {
  heading: "Lindy AI alternatives, compared on price and fit",
  lede: "Lindy is an AI employee for small businesses, billed per person with credits. These six alternatives cost less to start, can be hosted yourself, or fit one person better.",
  short: (
    <p>
      For one person or a small business that wants open source and no per-seat bill, we recommend <strong>HeyGofer</strong>. If you want
      a free assistant in your texts, look at <strong>Poke</strong>. If your team lives in Slack and needs a bot in meetings, look at{" "}
      <strong>Grok Bot</strong>.
    </p>
  ),
  why: (
    <>
      <p>Lindy covers a lot, including phone calls. Price is the usual reason to compare:</p>
      <ul>
        <li>
          Every active user costs $49.99 a month, with 5,000 credits each (<Cite href={SOURCES.lindyPricing}>Lindy pricing</Cite>).
        </li>
        <li>
          Larger jobs use more: Lindy&apos;s guide puts a big build at 1,000 to 2,500 credits, and extra credits cost $10 per 1,000 (
          <Cite href={SOURCES.lindyPricing}>Lindy pricing</Cite>).
        </li>
        <li>The trial credit, $50, lasts seven days.</li>
        <li>It is hosted by Lindy only, and we found no published source.</li>
      </ul>
      <p>If missed calls and meeting notes cost you money, Lindy can be worth it. Few others here do both.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer does the desk side of the same job: the inbox, calendar, lead research, invoice reminders, CRM updates and a morning
        brief. It starts from ready-made gofers for sales, support and finance, and asks before anything goes out.
      </p>
      <p>
        It is free to host yourself. The hosted plan will be ${PLAN.price} a month, and your AI provider bills you for the model at its
        own price. You can text it from iMessage, WhatsApp, Telegram or Slack.
      </p>
      <p>
        Lindy is ahead for teams. It makes phone calls, records meetings, has shared spaces, and offers SSO and a signed HIPAA agreement
        on its enterprise plan. HeyGofer has personal accounts and none of those today.
      </p>
    </>
  ),
  choose: [
    <>
      If you want open source without a bill per person, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you want a free helper by text for yourself, <strong>look at Poke</strong>.
    </>,
    <>
      If you want team spaces on your own server, <strong>look at Rakazo</strong>.
    </>,
    <>
      If you want meeting bots and company controls, <strong>look at Grok Bot</strong>.
    </>,
    <>
      If you need phone calls answered and meetings recorded, <strong>stay with Lindy</strong>.
    </>,
  ],
  questions: [
    [
      "Is there a free alternative to Lindy AI?",
      "Poke has a free plan. HeyGofer, Rakazo and OpenClaw are free to run on your own server or computer, and you pay your AI provider for the model.",
    ],
    [
      "Is there an open source alternative to Lindy?",
      "Yes. HeyGofer (AGPL-3.0) and Rakazo (Apache-2.0) are the closest, since both give the agent its own computer, connected apps, schedules and approvals.",
    ],
    [
      "How much does Lindy cost?",
      "Lindy's pricing page lists $49.99 a month for each active user with 5,000 credits, after a $50 trial credit that lasts seven days. Enterprise pricing is custom.",
    ],
    [
      "Can HeyGofer make phone calls like Lindy?",
      "No. You can call your gofer and talk to it, but it doesn't phone other people. If you need that, Lindy is the better choice.",
    ],
  ],
};

export const PERPLEXITY: AltContent = {
  heading: "Perplexity Computer alternatives: six options compared",
  lede: "Computer is the part of Perplexity that carries out tasks, paid for with credits. These six alternatives are open source, run locally, or cost less for everyday work.",
  short: (
    <p>
      If you want an agent for everyday tasks without buying credits, we recommend <strong>HeyGofer</strong>, which runs on your own AI
      account. For projects that end in a report or website, <strong>Manus</strong> is the closest match. For something local, look at{" "}
      <strong>OpenClaw</strong>.
    </p>
  ),
  why: (
    <>
      <p>Computer is at its best on research. According to Perplexity&apos;s help center:</p>
      <ul>
        <li>
          Tasks are paid for in credits. Max includes 10,000 a month. Pro includes none after a one-time bonus (
          <Cite href={SOURCES.perplexityComputer}>help center</Cite>).
        </li>
        <li>When credits run out, a task pauses until you add more.</li>
        <li>
          It normally runs in Perplexity&apos;s cloud. Running it on your own hardware needs a supported NVIDIA machine (
          <Cite href={SOURCES.perplexityComputer}>help center</Cite>).
        </li>
      </ul>
      <p>If your work starts with a search and ends with a cited document, it is a good fit. For errands, look wider.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        HeyGofer also gives you an agent with a cloud computer, schedules and connected apps. The bill works differently: you connect your
        own AI account, so there are no credits to run out halfway through a task.
      </p>
      <p>
        It is made to live in your chats. You text it from iMessage, WhatsApp, Telegram or Slack, and it signs in to the sites you use,
        with saved passwords the model never sees. The code is open, and you can host it yourself.
      </p>
      <p>
        Perplexity is ahead on research: cited search, premium data sources, and several agents working through a question at once.
      </p>
    </>
  ),
  choose: [
    <>
      If you want an open source agent for errands, on your own AI account, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you want finished sites, decks and video, <strong>look at Manus</strong>.
    </>,
    <>
      If you want an agent that works locally on your computer, <strong>look at OpenClaw</strong>.
    </>,
    <>
      If you work on documents in your own folders, <strong>look at Claude Cowork</strong>.
    </>,
    <>
      If cited research is the job, <strong>stay with Perplexity</strong>.
    </>,
  ],
  questions: [
    [
      "Is there an open source alternative to Perplexity Computer?",
      "Yes. HeyGofer, OpenClaw and Rakazo are open source agents that can browse, use your apps and run on a schedule. None of them has Perplexity's own search index, so for research they use a web search service you connect.",
    ],
    [
      "Is there a local alternative to Perplexity Computer?",
      "OpenClaw and Hermes Agent run on your own computer and can use a local model. HeyGofer runs on your own server, and can also use a model on your machine.",
    ],
    [
      "Is there a cheaper alternative to Perplexity Computer?",
      `For regular use, yes. Open source agents are free to run and you pay your AI provider directly. HeyGofer's hosted plan will be $${PLAN.price} a month with ${PLAN.includedHours} hours of computer time, plus your own model use.`,
    ],
    [
      "Is Perplexity Computer free?",
      "Some free accounts get a small, one-time number of turns to try it. After that it needs a paid plan and credits.",
    ],
  ],
};

export const POKE: AltContent = {
  heading: "Poke alternatives: AI assistants you can text",
  lede: "Poke is an AI assistant that lives in your messages. These six alternatives also answer by text, and add open source code, a computer of their own, or more control.",
  short: (
    <p>
      If you like texting an assistant and want it to do more on the web, we recommend <strong>HeyGofer</strong>: open source, with its
      own computer, in iMessage, WhatsApp and Telegram. If you want a free one from a big company, look at <strong>Muse</strong> in the
      US. For business calls and meetings, look at <strong>Lindy</strong>.
    </p>
  ),
  why: (
    <>
      <p>Poke is the easiest one here to start with. People outgrow it for a few reasons:</p>
      <ul>
        <li>
          The step up is steep. Pro is $19 a month, and the next plan, Ultra, is $199 (
          <Cite href={SOURCES.pokePricing}>Poke pricing</Cite>).
        </li>
        <li>
          Mail works with Gmail and Outlook only, with no plans for iCloud or Yahoo (<Cite href={SOURCES.pokeFaq}>Poke FAQ</Cite>).
        </li>
        <li>You can&apos;t see or choose the AI model by name, and we found no published source.</li>
      </ul>
      <p>If reminders and email by text are all you need, the free plan is hard to argue with.</p>
    </>
  ),
  heygofer: (
    <>
      <p>
        You text a gofer the way you text Poke, in iMessage, WhatsApp or Telegram, and in Slack too. Behind the chat it has a computer
        where it signs in to sites, fills in forms and downloads files, and you can watch its screen.
      </p>
      <p>
        You choose the AI model, read the code, and decide what it may do alone. It also prepares work from your Gmail and calendar and
        messages you when something needs you.
      </p>
      <p>
        Poke is ahead on getting started: text it and go. HeyGofer needs an AI account, and its hosted version is on a waitlist, so today
        you run it on your own server. It also has nothing like Poke Human, where a person makes the call for you.
      </p>
    </>
  ),
  choose: [
    <>
      If you want to text an open source assistant that can use websites, <strong>choose HeyGofer</strong>.
    </>,
    <>
      If you want a free agent with its own computer and live in the US, <strong>look at Muse</strong>.
    </>,
    <>
      If you run a small business and need calls handled, <strong>look at Lindy</strong>.
    </>,
    <>
      If you want to run an agent on your own computer, <strong>look at OpenClaw</strong>.
    </>,
    <>
      If you want the quickest start by text, <strong>stay with Poke</strong>.
    </>,
  ],
  questions: [
    [
      "What AI can I text on iMessage?",
      "Poke, Lindy, OpenClaw and HeyGofer all work in iMessage. Poke and Lindy are hosted. OpenClaw and HeyGofer are open source, and HeyGofer needs no Mac for it.",
    ],
    [
      "Is there an open source alternative to Poke?",
      "HeyGofer, OpenClaw and Hermes Agent are open source and answer in chat apps such as WhatsApp and Telegram.",
    ],
    [
      "Is Poke free?",
      "It has a free plan with email, calendar and app connections. Pro is $19 a month and Ultra is $199.",
    ],
    [
      "Which AI assistant works in WhatsApp?",
      "Poke, Muse, HeyGofer, OpenClaw and Hermes Agent all do. Muse is limited to the US for now, and OpenClaw and Hermes Agent need you to set up the connection yourself.",
    ],
  ],
};
