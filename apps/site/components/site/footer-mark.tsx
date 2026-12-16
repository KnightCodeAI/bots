"use client";

import { useSyncExternalStore } from "react";
import { BOTS, Face, type SiteBot } from "@/components/brand/bots";

const LETTERS: { letter: string; bot?: SiteBot; top: number }[] = [
  { letter: "g", bot: BOTS.social, top: 0.42 },
  { letter: "o", top: 0 },
  { letter: "f", bot: BOTS.gofer, top: 0.24 },
  { letter: "e", top: 0 },
  { letter: "r", bot: BOTS.analyst, top: 0.42 },
];

const onResize = (notify: () => void) => {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
};

export function FooterMark() {
  const width = useSyncExternalStore(onResize, () => window.innerWidth, () => 1440);
  const type = Math.min(width * 0.43, 544);
  const face = Math.round(type * 0.21);
  return (
    <p
      aria-hidden="true"
      className="display mt-[clamp(4rem,9vw,7rem)] flex justify-center pb-[0.12em] leading-[0.8] text-ink select-none"
      style={{ fontSize: type }}
    >
      {LETTERS.map(({ letter, bot, top }) => (
        <span key={letter} className="relative">
          {letter}
          {letter === "o" && (
            <span className="hand absolute -top-[0.22em] left-1/2 -translate-x-1/2 -rotate-6 text-[0.3em] leading-none font-semibold tracking-normal text-ink-soft">
              hey
            </span>
          )}
          {bot && (
            <span className="pointer-events-none absolute left-1/2" style={{ top: `${top}em`, transform: "translate(-50%, -96%)" }}>
              <span className="block transition-[translate] [&>*]:pointer-events-auto duration-300 ease-[cubic-bezier(0.3,0.7,0.4,1)] hover:-translate-y-3 motion-reduce:transition-none">
                <Face bot={bot} size={face} state={bot === BOTS.gofer ? "happy" : "idle"} />
              </span>
            </span>
          )}
        </span>
      ))}
    </p>
  );
}
