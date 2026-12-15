"use client";

import { useSyncExternalStore } from "react";
import { BOTS, Face, type SiteBot } from "@/components/brand/bots";
import { Wordmark } from "@/components/brand/wordmark";
import { COMPETITORS, vsPath } from "@/content/compare/registry";
import { APP_URL, LAUNCHED, SITE } from "@/lib/site";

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

const link =
  "inline-flex min-h-11 items-center rounded-lg text-[15px] text-ink-soft transition-colors hover:text-ink focus-visible:outline-[3px] focus-visible:outline-ink";

export function Footer() {
  const width = useSyncExternalStore(onResize, () => window.innerWidth, () => 1440);
  const type = Math.min(width * 0.43, 544);
  const face = Math.round(type * 0.21);
  const columns = [
    {
      title: "Product",
      links: [
        ["Jobs", "/jobs"],
        ["Integrations", "/integrations"],
        ["Voice", "/voice"],
        ["Pricing", "/pricing"],
        ["Security", "/security"],
        ["Download", "/download"],
        ["Try the demo", "/demo"],
      ],
    },
    {
      title: "Resources",
      links: [
        ["Docs", "/docs"],
        ["Self-host", "/self-host"],
        ["Blog", "/blog"],
        ["Changelog", "/changelog"],
        ["GitHub", SITE.github],
      ],
    },
    {
      title: "Compare",
      links: [...COMPETITORS.map((competitor) => [`vs ${competitor.name}`, vsPath(competitor.slug)] as const), ["All comparisons", "/compare"] as const],
    },
    {
      title: "Company",
      links: [
        ["About", "/about"],
        ["Contact", "/contact"],
        ...(LAUNCHED ? [["Sign in", APP_URL] as const] : []),
      ],
    },
    {
      title: "Legal",
      links: [
        ["Privacy", "/privacy"],
        ["Terms", "/terms"],
        ["Refunds", "/refunds"],
        ["Subprocessors", "/subprocessors"],
      ],
    },
  ];

  return (
    <footer className="overflow-hidden px-4 pt-8 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-ink/10 pt-10 sm:grid-cols-3 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto_auto] lg:gap-12">
          <div className="col-span-2 max-w-xs sm:col-span-3 lg:col-span-1">
            <a href="/" aria-label="HeyGofer home" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-ink focus-visible:outline-[3px] focus-visible:outline-ink">
              <Wordmark mark={30} className="text-2xl" />
            </a>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
              A helper with its own computer. Text it what you need, and get on with your day.
            </p>
          </div>
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="text-sm font-semibold text-ink">{column.title}</h2>
              <ul className="mt-2">
                {column.links.map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className={link}>
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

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
      </div>
    </footer>
  );
}
