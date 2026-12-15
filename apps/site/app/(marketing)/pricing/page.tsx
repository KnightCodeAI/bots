import { Face } from "@/components/brand/bots";
import { AppLogo, type ChatLogo } from "@/components/brand/chat-app-logos";
import { BOTS, type SiteBot } from "@/components/brand/crew";
import { CallToAction, FaqSection, Section, ToneCard } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { PlanCard } from "@/components/home/pricing";
import { PLAN } from "@/content/pricing";
import { JsonLd } from "@/seo/json-ld";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";
import { faqPage, graph, product } from "@/seo/structured-data";

export const metadata = pageMetadata(PAGES.pricing);

const QUESTIONS = [
  [
    "Do I pay for the AI separately?",
    "Yes. Your gofer runs on your own AI provider account, such as OpenAI, Anthropic, Google or OpenRouter. The provider bills you directly at its own price, and none of that money passes through HeyGofer.",
  ],
  [
    "What counts as computer time?",
    "Time your gofer's cloud computer is awake, counted in five-minute blocks. It wakes when a bot needs it or you open it, and sleeps after ten idle minutes.",
  ],
  [
    "What happens at my spending limit?",
    "Work that would go past it stops and your gofer tells you. Chat keeps working, and you can raise the limit or top up whenever you like.",
  ],
  [
    "What uses credits?",
    `Computer time past the ${PLAN.includedHours} included hours, and heavy use of some connected apps. Credits are bought in top-ups from $${PLAN.creditsFrom}.`,
  ],
  [
    "Can I cancel any time?",
    "Yes. Cancelling stops the next charge, and the plan keeps working until the end of the month you paid for. The refund policy has the details.",
  ],
  [
    "What happens to my data if I stop paying?",
    "You can still sign in, read your history and export it. Your bots stop working until you subscribe again.",
  ],
] as const;

const FACES: { bot: SiteBot; size: number; className: string; tilt: number }[] = [
  { bot: BOTS.inbox, size: 92, className: "left-[4%] top-[8%]", tilt: -10 },
  { bot: BOTS.researcher, size: 78, className: "left-[14%] bottom-[10%]", tilt: 8 },
  { bot: BOTS.designer, size: 84, className: "right-[5%] top-[12%]", tilt: 12 },
  { bot: BOTS.analyst, size: 72, className: "right-[15%] bottom-[6%]", tilt: -6 },
];

const CHATS: { name: ChatLogo; className: string; tilt: number }[] = [
  { name: "imessage", className: "left-[16%] top-[38%]", tilt: -8 },
  { name: "whatsapp", className: "left-[2%] bottom-[34%]", tilt: 10 },
  { name: "telegram", className: "right-[17%] top-[44%]", tilt: 7 },
  { name: "slack", className: "right-[3%] bottom-[30%]", tilt: -9 },
];

const INCLUDED = [
  { art: "computer", tone: "sky", title: `${PLAN.includedHours} hours on its own computer`, body: "A cloud computer where your gofer browses, signs in and fills in forms, every month." },
  { art: "files", tone: "butter", title: `${PLAN.storageGb} GB for files`, body: "Room for downloads, attachments, recordings and everything your gofer makes for you." },
  { art: "routines", tone: "mint", title: "Routines on a schedule", body: "Morning briefings, weekly chases and watchers that run when something happens." },
  { art: "memory", tone: "lilac", title: "Memory that sticks", body: "Your gofer keeps notes on what you tell it and recalls them when they matter." },
  { art: "chats", tone: "pink", title: "Every chat app", body: "iMessage, WhatsApp, Telegram, Slack, email and more. Same gofer, same memory." },
  { art: "padlock", tone: "peach", title: "Approvals and a vault", body: "It asks before it acts, and your passwords never reach the AI." },
] as const;

function Plus() {
  return (
    <span aria-hidden="true" className="display grid place-items-center text-5xl leading-none text-ink-mute">
      +
    </span>
  );
}

export default function PricingPage() {
  return (
    <ContentPage
      centered
      heading={`One plan. $${PLAN.price} a month.`}
      lede={`Everything HeyGofer does, for one price. No tiers, no seats. Try it free for ${PLAN.trialDays} days with ${PLAN.trialHours} hours of computer time.`}
    >
      <JsonLd data={graph(product, faqPage(QUESTIONS))} />

      <div className="dot-grid relative -mx-4 overflow-hidden rounded-[40px] px-4 py-10 sm:mx-0 sm:py-16 lg:py-20">
        <div aria-hidden="true" className="hidden lg:block">
          {FACES.map(({ bot, size, className, tilt }) => (
            <span key={bot.name} className={`absolute ${className}`} style={{ rotate: `${tilt}deg` }}>
              <Face bot={bot} size={size} state="idle" />
            </span>
          ))}
          {CHATS.map(({ name, className, tilt }) => (
            <span
              key={name}
              className={`sticker-edge absolute grid size-16 place-items-center rounded-[20px] bg-white ${className}`}
              style={{ rotate: `${tilt}deg` }}
            >
              <AppLogo name={name} className="size-9" />
            </span>
          ))}
        </div>
        <div className="relative mx-auto max-w-xl">
          <p aria-hidden="true" className="hand absolute -top-9 right-4 rotate-[4deg] text-[1.6rem] leading-none text-ink-soft sm:-right-6">
            that&rsquo;s it, really
          </p>
          <PlanCard />
        </div>
      </div>

      <Section id="costs" title="How the costs add up." lede="Three parts, and only the first one comes from us every month.">
        <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
          <ToneCard tone="butter" bot={BOTS.gofer} title={`$${PLAN.price} a month for HeyGofer`}>
            The plan: your gofer, its computer for {PLAN.includedHours} hours, its memory, routines and every chat app.
          </ToneCard>
          <Plus />
          <ToneCard tone="lilac" bot={BOTS.researcher} title="Your AI provider, at its price">
            Your gofer thinks with your own OpenAI, Anthropic, Google or OpenRouter account. The provider bills you directly.
          </ToneCard>
          <Plus />
          <ToneCard tone="mint" bot={BOTS.analyst} title="Credits, only if you need them">
            Past {PLAN.includedHours} hours, extra computer time comes from credits, from ${PLAN.creditsFrom}. Set a monthly limit and
            it stops before going over.
          </ToneCard>
        </div>
      </Section>

      <Section id="included" title="Everything is included." lede="No add-ons to unlock. Every account gets the whole product.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {INCLUDED.map((item) => (
            <ToneCard key={item.title} tone={item.tone} art={item.art} title={item.title}>
              {item.body}
            </ToneCard>
          ))}
        </div>
        <p className="mt-8 text-[15px] text-ink-soft">
          How each of these is kept safe is on the{" "}
          <a href="/security" className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
            security page
          </a>
          . Cancelling and refunds are covered by the{" "}
          <a href="/refunds" className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
            refund policy
          </a>
          .
        </p>
      </Section>

      <Section id="self-host" title="Or run it yourself, free." lede="HeyGofer is open source under the AGPL. On your own server you pay only for the server, your AI provider and, if you use them, cloud computers.">
        <a
          href="/self-host"
          className="inline-flex min-h-12 items-center rounded-full bg-ink px-6 text-[16px] font-semibold text-paper focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          How to self-host
        </a>
      </Section>

      <FaqSection id="questions" title="Pricing, answered." lede="What you pay for, what you don't, and what happens if you stop." items={QUESTIONS} bot={BOTS.analyst} />

      <CallToAction title={`Try it free for ${PLAN.trialDays} days.`} body="Text your gofer an errand today. If it isn't for you, cancel before the trial ends and pay nothing." />
    </ContentPage>
  );
}
