"use client";

import { BOTS, Face } from "@/components/brand/bots";

const QUESTIONS = [
  [
    "What is a gofer?",
    "An assistant with its own chat, memory, files and computer. Message it what you need; it does the work and tells you when it is done or needs you.",
  ],
  [
    "Does it act without asking me?",
    "You choose. It can ask before every change, ask only about anything risky or off-task, or act on its own for errands you started. An approval covers one exact action, once, and nothing it reads in an email or on a web page can give it more permission.",
  ],
  [
    "Can it spend my money?",
    "Only if you link a wallet (in the US). Each bot has a limit per purchase and per month, every purchase is approved with your passkey, and it pays with a single-use card made for that purchase.",
  ],
  [
    "Does the AI see my passwords?",
    "No. Saved logins and cards are filled in for it, only on the site they belong to, and are never shown to the model.",
  ],
  [
    "What happens when I close my laptop?",
    "Nothing changes. Your gofer works on its own computer in the cloud and sends you a notification when it needs you.",
  ],
  [
    "Which AI does it run on?",
    "Your own. Connect your AI provider account and your gofer runs on it, so model use is billed by your provider at their price.",
  ],
  [
    "Which apps can it use?",
    "Mail, calendar, code, files and a long list of others, plus any MCP server or API you add yourself. Each bot uses only the apps you turn on for it.",
  ],
  [
    "Where can I message it?",
    "In the web and desktop apps, by email, and from Slack, Telegram, WhatsApp, Discord, Microsoft Teams or Google Chat. iMessage works through BlueBubbles on your own Mac.",
  ],
] as const;

export function Faq() {
  return (
    <section aria-labelledby="faq" className="px-4 pb-28 sm:px-8">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16">
        <div className="lg:sticky lg:top-10 lg:self-start">
          <Face bot={BOTS.gofer} size={72} state="happy" />
          <h2 id="faq" className="display mt-6 text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.02] text-ink">
            Questions, answered.
          </h2>
          <p className="mt-4 max-w-sm text-[17px] leading-relaxed text-ink-soft">
            The short version of what it does, what it asks first and what it never sees.
          </p>
        </div>
        <div className="divide-y divide-ink/10 border-y border-ink/10">
          {QUESTIONS.map(([question, answer]) => (
            <details key={question} className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-[clamp(1.05rem,1.6vw,1.25rem)] font-semibold text-ink focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink [&::-webkit-details-marker]:hidden">
                {question}
                <span
                  aria-hidden="true"
                  className="relative grid size-9 shrink-0 place-items-center rounded-full bg-paper-deep transition-[rotate,background-color] duration-300 group-open:rotate-45 group-open:bg-marker motion-reduce:transition-none"
                >
                  <span className="absolute h-0.5 w-3.5 rounded-full bg-ink" />
                  <span className="absolute h-3.5 w-0.5 rounded-full bg-ink" />
                </span>
              </summary>
              <p className="max-w-2xl pr-12 pb-6 text-[16px] leading-relaxed text-ink-soft">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
