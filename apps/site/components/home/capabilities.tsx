import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import { Face } from "@/components/brand/bots";
import { BOTS } from "@/components/brand/crew";
import { AppLogo, type ChatLogo } from "@/components/brand/chat-app-logos";
import booking from "@/assets/shots/booking.webp";
import call from "@/assets/shots/call.webp";
import laptop from "@/assets/shots/laptop-closed.webp";
import launch from "@/assets/shots/launch.webp";
import memory from "@/assets/shots/memory.webp";
import routines from "@/assets/shots/routines.webp";

function Tile({
  title,
  body,
  more,
  tone,
  dark,
  className = "",
  children,
}: {
  title: string;
  body: string;
  more: readonly [label: string, href: string];
  tone: string;
  dark?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-[32px] ${dark ? "text-white" : "text-ink"} ${className}`}
      style={{ background: tone }}
    >
      <div className="relative z-10 max-w-[26rem] px-7 pt-7 sm:px-9 sm:pt-9">
        <h3 className="display text-[clamp(1.5rem,2.4vw,1.95rem)] leading-[1.05]">{title}</h3>
        <p className={`mt-2.5 text-[15px] leading-relaxed ${dark ? "text-white/70" : "text-ink/70"}`}>{body}</p>
        <a
          href={more[1]}
          className="relative mt-3 inline-block text-[15px] font-semibold underline decoration-1 underline-offset-[0.2em] after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 hover:decoration-2 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-current"
        >
          {more[0]}
        </a>
      </div>
      <div className={`relative mt-8 flex flex-1 items-end justify-center`}>{children}</div>
    </article>
  );
}

function Shot({ src, alt, className = "", tilt = 0, natural, fit }: { src: StaticImageData; alt: string; className?: string; tilt?: number; natural?: boolean; fit?: boolean }) {
  return (
    <div
      className={`shrink-0 overflow-hidden rounded-[20px] bg-[#fcfcfc] p-1.5 shadow-[0_1px_0_rgb(255_255_255/0.9)_inset,0_0_0_1px_rgb(27_27_24/0.06),0_24px_48px_-20px_rgb(27_27_24/0.35)] transition-[rotate,translate] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:-translate-y-1.5 group-hover:rotate-0 motion-reduce:transition-none ${className}`}
      style={{ rotate: `${tilt}deg`, ...(natural ? { width: src.width / 2 + 12, maxWidth: fit ? "calc(100% - 2.5rem)" : "none" } : null) }}
    >
      <Image src={src} alt={alt} sizes="(min-width: 1024px) 640px, 92vw" className="block h-auto w-full rounded-[14px]" />
    </div>
  );
}

const CHATS: { name: ChatLogo; label: string; href: string; tilt: number }[] = [
  { name: "imessage", label: "AI assistant for iMessage", href: "/ai-assistant/imessage", tilt: -8 },
  { name: "whatsapp", label: "WhatsApp AI assistant", href: "/ai-assistant/whatsapp", tilt: 6 },
  { name: "telegram", label: "Telegram AI assistant", href: "/ai-assistant/telegram", tilt: -4 },
  { name: "slack", label: "AI agent for Slack", href: "/integrations/slack", tilt: 9 },
];

export function Capabilities() {
  return (
    <section aria-labelledby="capabilities" className="px-4 pb-28 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 id="capabilities" className="display max-w-3xl text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.02] text-ink">
          More than a chat window.
        </h2>
        <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-ink-soft">
          Every gofer gets a computer, a memory, a phone line and a team to hand work to.
        </p>

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          <Tile
            title="Close the laptop. Your gofer keeps going."
            body="It works on its own computer in the cloud, so errands finish while you sleep."
            more={["An AI agent with its own computer", "/ai-assistant/computer-use"]}
            tone="#050505"
            dark
            className="lg:min-h-[460px] lg:col-span-2"
          >
            <Image
              src={laptop}
              alt=""
              sizes="(min-width: 1024px) 760px, 100vw"
              className="pointer-events-none absolute bottom-0 left-1/2 w-[118%] max-w-none -translate-x-1/2 select-none"
            />
            <Shot
              src={booking}
              alt="Gofer replying that it booked a corner table for four at Lupa"
              tilt={-2}
              natural
              fit
              className="relative mb-[clamp(6.5rem,13vw,10rem)]"
            />
          </Tile>

          <Tile
            title="Call it out loud."
            body="Ring your gofer and talk it through. It listens, answers and gets on with it."
            more={["An AI voice assistant you can call", "/voice"]}
            tone="#e4dbff"
            className="lg:min-h-[460px]"
          >
            <div className="flex w-full flex-col items-center gap-6 px-6 pb-10">
              <Face bot={BOTS.gofer} size={124} state="listening" />
              <Shot src={call} alt="A live call with Gofer, listening" tilt={2} className="w-full max-w-[360px]" />
            </div>
          </Tile>

          <Tile
            title="It remembers you."
            body="Aisle seats, quiet tables, who signs off on what. It keeps notes you can read and correct."
            more={["An AI agent with memory", "/ai-assistant/memory"]}
            tone="#ffe58a"
            className="lg:min-h-[420px]"
          >
            <Shot src={memory} alt="Gofer's notes on your preferences" tilt={-2.5} natural fit className="mb-10" />
          </Tile>

          <Tile
            title="Runs on a schedule."
            body="A briefing every weekday at 8. A summary the moment an incident fires."
            more={["A 24/7 AI agent", "/ai-assistant/always-on"]}
            tone="#c8f0d8"
            className="lg:min-h-[420px]"
          >
            <Shot src={routines} alt="Two routines switched on" tilt={2} natural fit className="mb-14" />
          </Tile>

          <Tile
            title="Brings in the team."
            body="Gofer hands work to the right bot, and they sort it out in one thread."
            more={["A team of AI agents", "/ai-assistant/agent-team"]}
            tone="#ffd6e8"
            className="lg:min-h-[420px]"
          >
            <Shot src={launch} alt="A group thread where Reviewer and Gofer answer what is left before launch" tilt={-1.5} natural fit className="mb-10" />
          </Tile>

          <article className="relative grid overflow-hidden rounded-[32px] bg-[#d9e8ff] px-7 py-9 sm:px-9 lg:col-span-3 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <div className="max-w-md">
              <h3 className="display text-[clamp(1.5rem,2.4vw,1.95rem)] leading-[1.05] text-ink">Text it from the apps you already use.</h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-ink/70">
                iMessage, WhatsApp, Telegram or Slack. Same gofer, same memory, wherever you message it.
              </p>
            </div>
            <ul className="mt-8 flex items-center justify-center gap-[clamp(0.75rem,3vw,2.5rem)] lg:mt-0">
              {CHATS.map((chat) => (
                <li
                  key={chat.name}
                  className="sticker-edge grid size-[clamp(4rem,9vw,6.5rem)] place-items-center rounded-[28%] bg-white shadow-[0_18px_36px_-16px_rgb(27_27_24/0.35)] transition-[rotate,translate] duration-300 hover:-translate-y-1 hover:rotate-0"
                  style={{ rotate: `${chat.tilt}deg` }}
                >
                  <a
                    href={chat.href}
                    aria-label={chat.label}
                    className="grid size-full place-items-center rounded-[inherit] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    <AppLogo name={chat.name} className="size-[58%]" />
                  </a>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
