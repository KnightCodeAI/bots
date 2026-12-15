"use client";

import type { AvatarState } from "@heygofer/ui/avatar";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { BOTS, Face, inkOf, type SiteBot } from "@/components/brand/bots";
import { Icon, type IconName } from "@/components/brand/icons";
import { ProductDemo } from "@/components/home/product-demo";
import { AppLogo, type ChatLogo } from "@/components/brand/chat-app-logos";
import { APP_URL } from "@/lib/site";

const STICKERS: { bot: SiteBot; tilt: number; size: number; at: readonly [left: number, top: number] }[] = [
  { bot: BOTS.gofer, tilt: -8, size: 92, at: [5, 6] },
  { bot: BOTS.reviewer, tilt: 7, size: 82, at: [6, 46] },
  { bot: BOTS.inbox, tilt: -4, size: 100, at: [3, 74] },
  { bot: BOTS.researcher, tilt: 8, size: 96, at: [86, 6] },
  { bot: BOTS.designer, tilt: -6, size: 90, at: [88, 56] },
];

const ERRANDS: { icon: IconName; label: string; gofer: number; state: AvatarState; ask: string; reply: string }[] = [
  {
    icon: "table",
    label: "book the table",
    gofer: 0,
    state: "searching",
    ask: "table for 4 on friday? somewhere we can actually hear each other",
    reply: "Booked Lupa for 8:15 on Friday, a corner table for four. The confirmation is in your inbox.",
  },
  {
    icon: "terminal",
    label: "fix the red build",
    gofer: 1,
    state: "coding",
    ask: "main is red again after last night's merge, can you take a look",
    reply: "A test was waiting on a slow API. I mocked it, CI is green, and the fix is up as a PR for you.",
  },
  {
    icon: "envelope",
    label: "chase the invoice",
    gofer: 2,
    state: "writing",
    ask: "kite studio still hasn't paid the march invoice, can you nudge them",
    reply: "Sent them a friendly reminder with the invoice attached. I'll check the account again on Monday.",
  },
  {
    icon: "merge",
    label: "review the PR",
    gofer: 1,
    state: "reading",
    ask: "can you review #412 before standup?",
    reply: "Left six comments on #412. One real bug: the retry loop never stops on a 401. I suggested a fix inline.",
  },
  {
    icon: "palette",
    label: "design the banner",
    gofer: 4,
    state: "working",
    ask: "we need a launch banner for the blog and X, keep it on brand",
    reply: "Made three versions in your brand colours. They're in the Figma file, and my pick is the second.",
  },
  {
    icon: "plane",
    label: "find a cheaper flight",
    gofer: 3,
    state: "searching",
    ask: "watch flights to goa for the 14th and tell me if one drops under ₹6,000",
    reply: "One just dropped to ₹5,420, IndiGo at 7:05 am. Want it? I'll ask again before I pay.",
  },
  {
    icon: "bug",
    label: "triage the bugs",
    gofer: 1,
    state: "working",
    ask: "sort out the issues that came in over the weekend",
    reply: "Labelled 14 issues, closed 3 duplicates and flagged 2 crashes for you. The rest are in the backlog.",
  },
  {
    icon: "notes",
    label: "write release notes",
    gofer: 0,
    state: "writing",
    ask: "draft the notes for v2.4 from what merged this sprint",
    reply: "Drafted the v2.4 notes from 23 merged PRs, grouped by feature. They're in the doc for your edits.",
  },
  {
    icon: "video",
    label: "cut the demo video",
    gofer: 4,
    state: "working",
    ask: "trim yesterday's demo recording to under a minute with captions",
    reply: "Cut it to 58 seconds, added captions and exported one for X and one for LinkedIn.",
  },
  {
    icon: "form",
    label: "fill the visa form",
    gofer: 0,
    state: "writing",
    ask: "can you do the schengen visa form? everything is in my drive folder",
    reply: "All eleven pages are filled in from your documents. Two answers need you before I submit.",
  },
];

const WHILES: { icon: IconName; label: string }[] = [
  { icon: "moon", label: "sleep" },
  { icon: "calendar", label: "sit in meetings" },
  { icon: "target", label: "do deep work" },
  { icon: "umbrella", label: "lie on a beach" },
  { icon: "paw", label: "walk the dog" },
];

type ChatApp = { label: string; logo: ChatLogo };

const APPS: ChatApp[] = [
  { label: "iMessage", logo: "imessage" },
  { label: "WhatsApp", logo: "whatsapp" },
  { label: "Telegram", logo: "telegram" },
  { label: "Slack", logo: "slack" },
];

const BEAT_MS = 4500;
const BEATS = ["errand", "app", "errand", "pastime"] as const;

const vars = (values: Record<string, string>) => values as CSSProperties;

function Chip({
  lead,
  label,
  tone,
  tilt,
  onSwap,
  className = "",
}: {
  lead: ReactNode;
  label: string;
  tone: string;
  tilt: number;
  onSwap: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onSwap}
      aria-describedby="swap-hint"
      style={vars({ "--tilt": `${tilt}deg`, "--chip": tone })}
      className={`marker relative mx-0 inline-flex cursor-pointer after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:min-h-full after:-translate-y-1/2 items-center px-[0.16em] pb-[0.05em] align-baseline leading-[1.08] whitespace-nowrap text-ink rotate-(--tilt) transition-[rotate,scale] duration-200 hover:scale-[1.03] hover:rotate-0 focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-ink active:scale-95 ${className}`}
    >
      <span key={label} className="slap inline-flex items-center gap-[0.18em]">
        {lead}
        {label}
      </span>
    </button>
  );
}

function ErrandTile({ icon, bot }: { icon: IconName; bot: SiteBot }) {
  return (
    <span
      className="inline-grid size-[0.76em] shrink-0 translate-y-[0.02em] place-items-center rounded-[0.22em] text-white shadow-[inset_0_-0.05em_0_rgb(0_0_0/0.15)]"
      style={{ background: inkOf(bot) }}
    >
      <Icon name={icon} className="size-[0.5em]" />
    </span>
  );
}

function Yours() {
  return (
    <span
      aria-hidden="true"
      className="hand pointer-events-none absolute -top-4 left-[calc(50%-7.4rem)] z-30 flex items-start gap-0.5 text-[1.6rem] leading-none text-ink-soft sm:-top-6 sm:left-[calc(50%-10rem)] xl:top-[calc(6%-1.9rem)] xl:left-[calc(5%+7.4rem)]"
    >
      <svg viewBox="0 0 48 36" className="mt-2 h-7 w-9 -scale-x-100 text-sky" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 4c14 0 30 6 36 24M34 24l8 6 3-9" />
      </svg>
      yours
    </span>
  );
}

const onResize = (notify: () => void) => {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
};

function stickerPx(size: number, width: number) {
  if (width >= 1280) return Math.round(size * 1.25);
  return Math.round(Math.min(size, Math.max(size * 0.56, (size / 11) * (width / 100))));
}

function Stickers({ active, busy, state }: { active: number; busy: boolean; state: AvatarState }) {
  const width = useSyncExternalStore(onResize, () => window.innerWidth, () => 1440);
  const [offsets, setOffsets] = useState(() => STICKERS.map(() => ({ x: 0, y: 0 })));
  const [held, setHeld] = useState<number | null>(null);
  const drag = useRef<{ i: number; sx: number; sy: number; ox: number; oy: number } | null>(null);

  const grab = (event: PointerEvent<HTMLDivElement>, i: number) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { i, sx: event.clientX, sy: event.clientY, ox: offsets[i].x, oy: offsets[i].y };
    setHeld(i);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const next = { x: d.ox + event.clientX - d.sx, y: d.oy + event.clientY - d.sy };
    setOffsets((all) => all.map((p, j) => (j === d.i ? next : p)));
  };
  const drop = () => {
    drag.current = null;
    setHeld(null);
  };

  return (
    <div
      aria-hidden="true"
      className="relative z-20 mx-auto flex h-[clamp(84px,12vw,140px)] max-w-3xl items-end justify-center gap-[clamp(2px,2.2vw,30px)] xl:pointer-events-none xl:absolute xl:inset-0 xl:block xl:h-auto xl:max-w-none"
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 hidden size-full text-ink/25 xl:block"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      >
        <path className="route" vectorEffect="non-scaling-stroke" d="M9 14C28-4 68-6 88 18" />
        <path className="route" vectorEffect="non-scaling-stroke" d="M14 54C10 64 6 72 8 82" />
        <path className="route" vectorEffect="non-scaling-stroke" d="M8 86C34 108 70 106 92 64" />
      </svg>
      <Yours />
      {STICKERS.map((g, i) => {
        const hopping = busy && active === i;
        return (
          <div
            key={g.bot.name}
            onPointerDown={(e) => grab(e, i)}
            onPointerMove={move}
            onPointerUp={drop}
            onPointerCancel={drop}
            className="pointer-events-auto relative w-(--w) cursor-grab touch-none select-none active:cursor-grabbing xl:absolute xl:top-(--top) xl:left-(--left) xl:w-(--w-xl)"
            style={{
              ...vars({
                "--w": `clamp(${Math.round(g.size * 0.56)}px, ${(g.size / 11).toFixed(1)}vw, ${g.size}px)`,
                "--w-xl": `${Math.round(g.size * 1.25)}px`,
                "--left": `${g.at[0]}%`,
                "--top": `${g.at[1]}%`,
              }),
              translate: `${offsets[i].x}px ${offsets[i].y}px`,
              rotate: `${g.tilt + (held === i ? 6 : 0)}deg`,
              scale: held === i ? "1.1" : "1",
              zIndex: held === i ? 40 : 1,
              transition: "scale 200ms, rotate 200ms",
            }}
          >
            <div className="stick-on" style={vars({ "--delay": `${180 + i * 110}ms` })}>
              {hopping && (
                <span className="slap absolute -top-7 left-1/2 z-10 -translate-x-1/2 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-paper">
                  on it
                </span>
              )}
              <Face bot={g.bot} size={stickerPx(g.size, width)} state={hopping ? state : "idle"} className="sticker-shadow" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Hero() {
  const [errandIndex, setErrandIndex] = useState(0);
  const [whileIndex, setWhileIndex] = useState(0);
  const [appIndex, setAppIndex] = useState(0);
  const [tapped, setTapped] = useState(false);
  const [busy, setBusy] = useState(false);
  const app = APPS[appIndex];
  const errand = ERRANDS[errandIndex];
  const pastime = WHILES[whileIndex];

  const [holding, setHolding] = useState(false);
  const [stillness, setStillness] = useState(false);
  const rotating = !holding && !stillness;

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStillness(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!busy) return;
    const timer = window.setTimeout(() => setBusy(false), 900);
    return () => window.clearTimeout(timer);
  }, [busy, errandIndex]);

  const swapErrand = () => {
    setErrandIndex((i) => (i + 1) % ERRANDS.length);
    setBusy(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  };
  const swapPastime = () => setWhileIndex((i) => (i + 1) % WHILES.length);
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setTimeout(() => {
      const next = BEATS[beat % BEATS.length];
      if (next === "errand") swapErrand();
      else if (next === "app") setAppIndex((i) => (i + 1) % APPS.length);
      else swapPastime();
      setBeat((b) => b + 1);
    }, BEAT_MS);
    return () => window.clearTimeout(timer);
  }, [rotating, beat, errandIndex, appIndex, whileIndex]);

  return (
    <section className="relative px-4 pb-24 text-center sm:px-8">
      <div aria-hidden="true" className="halftone pointer-events-none absolute inset-x-0 -top-24 h-[56rem]" />

      <div className="relative mx-auto max-w-7xl pt-2 sm:pt-4 xl:pt-16 xl:pb-8">
        <Stickers active={errand.gofer} busy={busy} state={errand.state} />

        <h1
          onPointerEnter={() => setHolding(true)}
          onPointerLeave={() => setHolding(false)}
          onFocus={() => setHolding(true)}
          onBlur={() => setHolding(false)}
          className="display relative mx-auto mt-6 max-w-5xl text-[clamp(1.6rem,7.4vw,4.6rem)] leading-[1.14] text-balance text-ink-mute max-sm:min-h-[5.6em] max-sm:leading-[1.4] sm:mt-8 xl:mt-0"
        >
          <span className="block text-ink">
            Text a gofer on{" "}
            <Chip
              lead={<AppLogo name={app.logo} className="size-[0.72em] shrink-0 translate-y-[0.03em]" />}
              label={app.label}
              tone="#ffffff"
              tilt={-1.5}
              className="shadow-[0_0.04em_0_rgb(27_27_24/0.06),0_0_0_1px_rgb(27_27_24/0.08)]"
              onSwap={() => {
                setTapped(true);
                setAppIndex((i) => (i + 1) % APPS.length);
              }}
            />
            .
          </span>{" "}
          <span className="block">
            It&rsquo;ll{" "}
            <Chip
              lead={<ErrandTile icon={errand.icon} bot={STICKERS[errand.gofer].bot} />}
              label={errand.label}
              tone="var(--color-marker)"
              tilt={-1}
              onSwap={() => {
                setTapped(true);
                swapErrand();
              }}
            />
          </span>{" "}
          <span className="block">
            while you{" "}
            <Chip
              lead={<Icon name={pastime.icon} className="size-[0.64em] shrink-0 translate-y-[0.02em]" />}
              label={pastime.label}
              tone="var(--color-lilac)"
              tilt={1.5}
              onSwap={() => {
                setTapped(true);
                swapPastime();
              }}
            />
            .
          </span>
        </h1>

        <div className="relative mt-5 flex items-center justify-center gap-3 text-sm text-ink-soft">
          <p id="swap-hint" className="inline-flex items-center gap-1.5">
            {tapped ? "They all work. Try another." : "Tap a highlighted word to swap it."}
            <svg viewBox="0 0 40 24" className="h-4 w-7 -translate-y-1 text-sky" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M3 20c8 2 20-2 26-13M22 6l7 1 1 7" />
            </svg>
          </p>
        </div>

        <p className="relative mx-auto mt-6 max-w-[37rem] text-lg leading-[1.65] text-pretty text-ink-soft">
          <strong className="font-semibold text-ink">HeyGofer</strong> gives you a helper with its own computer in the cloud. Text it
          from{" "}
          {APPS.map((a, i) => (
            <Fragment key={a.label}>
              {i === 0 ? "" : i === APPS.length - 1 ? " or " : ", "}
              <span className="inline-flex items-baseline gap-1 font-semibold whitespace-nowrap text-ink">
                <AppLogo name={a.logo} className="size-[0.95em] shrink-0 translate-y-[0.14em]" />
                {a.label}
              </span>
            </Fragment>
          ))}
          , and it signs in to your sites, gets the errand done and asks before it pays for anything.
        </p>

        <div className="relative mt-8 flex flex-col items-center gap-3">
          <a
            href={APP_URL}
            className="sticker-edge inline-flex items-center rounded-full bg-ink px-7 py-3.5 text-lg font-semibold text-paper transition-[rotate,scale] duration-200 hover:-rotate-2 hover:scale-[1.03] focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-ink active:scale-95"
          >
            Get your gofer
          </a>
          <p className="inline-flex items-center gap-1.5 text-sm text-ink-soft">
            <Icon name="moon" className="size-4 text-grape" />
            Keeps going with your laptop shut.
          </p>
        </div>
      </div>

      <ProductDemo />
    </section>
  );
}
