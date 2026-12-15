import type { ReactNode } from "react";
import { Face } from "@/components/brand/bots";
import { BOTS, type SiteBot } from "@/components/brand/crew";
import { Art, type ArtName } from "@/components/brand/illustrations";
import { APP_URL, START } from "@/lib/site";

export const TONES = {
  lilac: "#e4dbff",
  mint: "#c8f0d8",
  sky: "#d4e6ff",
  peach: "#ffe0cf",
  pink: "#ffd9ec",
  butter: "#fff1b8",
  white: "#ffffff",
} as const;

export type Tone = keyof typeof TONES;

export function Section({ id, title, lede, className = "", children }: { id?: string; title?: string; lede?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`mt-24 sm:mt-32 ${className}`}>
      {title && (
        <h2 id={id} className="display max-w-3xl text-[clamp(2rem,4.6vw,3.4rem)] leading-[1.02] text-balance text-ink">
          {title}
        </h2>
      )}
      {lede && <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-pretty text-ink-soft">{lede}</p>}
      <div className={title || lede ? "mt-10 sm:mt-12" : ""}>{children}</div>
    </section>
  );
}

export function ToneCard({
  tone,
  bot,
  art,
  title,
  className = "",
  children,
}: {
  tone: Tone;
  bot?: SiteBot;
  art?: ArtName;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <article
      className={`group flex flex-col rounded-[32px] p-7 sm:p-8 ${tone === "white" ? "shadow-[0_0_0_1px_rgb(27_27_24/0.06)]" : ""} ${className}`}
      style={{ background: TONES[tone] }}
    >
      {bot ? (
        <Face bot={bot} size={56} state="idle" className="mb-6 self-start" />
      ) : art ? (
        <Art name={art} className="mb-5 -ml-2 h-28 w-auto self-start transition-[rotate] duration-300 group-hover:-rotate-3 motion-reduce:transition-none" />
      ) : null}
      <h3 className="display text-[clamp(1.35rem,2.1vw,1.7rem)] leading-[1.08] text-balance text-ink">{title}</h3>
      <div className="mt-2.5 text-[15px] leading-relaxed text-pretty text-ink/70">{children}</div>
    </article>
  );
}

export function FaqList({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <div className="divide-y divide-ink/10 border-y border-ink/10">
      {items.map(([question, answer]) => (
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
  );
}

export function FaqSection({ id, title, lede, items, bot = BOTS.gofer }: { id: string; title: string; lede: string; items: readonly (readonly [string, string])[]; bot?: SiteBot }) {
  return (
    <section aria-labelledby={id} className="mt-24 grid gap-10 sm:mt-32 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <Face bot={bot} size={72} state="happy" />
        <h2 id={id} className="display mt-6 text-[clamp(2rem,4.6vw,3.4rem)] leading-[1.02] text-ink">
          {title}
        </h2>
        <p className="mt-4 max-w-sm text-[17px] leading-relaxed text-ink-soft">{lede}</p>
      </div>
      <FaqList items={items} />
    </section>
  );
}

const CREW = [BOTS.inbox, BOTS.reviewer, BOTS.gofer, BOTS.designer, BOTS.researcher];

export function CallToAction({ title, body }: { title: string; body: string }) {
  return (
    <section aria-labelledby="cta" className="mt-24 sm:mt-32">
      <div className="relative overflow-hidden rounded-[40px] bg-ink px-6 py-16 text-center sm:px-12 sm:py-20">
        <div aria-hidden="true" className="flex items-end justify-center gap-[clamp(0.25rem,2vw,1.25rem)]">
          {CREW.map((bot, i) => (
            <Face key={bot.name} bot={bot} size={i === 2 ? 92 : 64} state={i === 2 ? "happy" : "idle"} />
          ))}
        </div>
        <h2 id="cta" className="display mx-auto mt-8 max-w-2xl text-[clamp(2.2rem,6vw,4.2rem)] leading-[1.02] text-balance text-paper">
          {title}
        </h2>
        <p className="mx-auto mt-4 max-w-md text-[17px] leading-relaxed text-paper/70">{body}</p>
        <a
          href={APP_URL}
          className="sticker-edge mt-9 inline-flex min-h-12 items-center rounded-full bg-marker px-7 text-[17px] font-semibold text-ink transition-[rotate,scale] duration-200 hover:-rotate-2 active:scale-[0.98] focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-marker"
        >
          {START}
        </a>
      </div>
    </section>
  );
}

export function CodeBlock({ label, children }: { label: string; children: string }) {
  return (
    <figure className="overflow-hidden rounded-[24px] bg-ink">
      <figcaption className="border-b border-paper/10 px-5 py-3 text-sm font-medium text-paper/60">{label}</figcaption>
      <pre className="overflow-x-auto px-5 py-4 text-[14px] leading-relaxed text-paper">
        <code>{children}</code>
      </pre>
    </figure>
  );
}
