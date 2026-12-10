"use client";

import { TEMPLATE_AREAS, TEMPLATES } from "@bots/protocol/templates";
import { useEffect, useRef, useState } from "react";
import { Face, bubbleOf, inkOf, type SiteBot } from "@/components/brand/bots";
import { CONNECTOR_LOGOS, CONNECTOR_MARKS } from "@/components/brand/connector-logos";
import { AppLogo } from "@/components/brand/chat-app-logos";

type Area = (typeof TEMPLATE_AREAS)[number];

const AREA_LABEL: Partial<Record<Area, string>> = {
  "Customer support": "Support",
  "Operations and finance": "Finance",
  "Recruiting and people": "Hiring",
};

const APP_LABEL: Record<string, string> = {
  github: "GitHub",
  slack: "Slack",
  linear: "Linear",
  sentry: "Sentry",
  bigquery: "BigQuery",
  notion: "Notion",
  buffer: "Buffer",
  "search-console": "Search Console",
  semrush: "Semrush",
  mailchimp: "Mailchimp",
  zendesk: "Zendesk",
  intercom: "Intercom",
  hubspot: "HubSpot",
  gmail: "Gmail",
  "google-calendar": "Google Calendar",
  airtable: "Airtable",
  "google-drive": "Google Drive",
  quickbooks: "QuickBooks",
  stripe: "Stripe",
  workday: "Workday",
  bamboohr: "BambooHR",
  salesforce: "Salesforce",
  outlook: "Outlook",
};

const AREAS: Area[] = ["Productivity", ...TEMPLATE_AREAS.filter((a) => a !== "Productivity")];

const asked = (line: string) => line.replace(/[:\s]+$/, "");

const addressed = (text: string) => text.replace(/\bthe user's\b/gi, "your").replace(/\bthe user\b/gi, "you");

const botOf = (template: (typeof TEMPLATES)[number]): SiteBot => ({
  name: template.name,
  shape: template.avatar.shape,
  color: template.avatar.color,
});

function ConnectorLogo({ id }: { id: string }) {
  if (id === "slack") return <AppLogo name="slack" className="size-4" />;
  const logo = CONNECTOR_LOGOS[id];
  if (logo)
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill={logo.color}>
        <path d={logo.path} />
      </svg>
    );
  const mark = CONNECTOR_MARKS[id];
  return (
    <span aria-hidden="true" className="grid size-4 place-items-center rounded-[4px] text-[10px] font-bold text-white" style={{ background: mark?.color ?? "#85857c" }}>
      {mark?.letter ?? id[0]?.toUpperCase()}
    </span>
  );
}

export function Jobs() {
  const [area, setArea] = useState<Area>("Productivity");
  const inArea = TEMPLATES.filter((t) => t.area === area);
  const [pickedId, setPickedId] = useState<string | undefined>(inArea[0]?.id);
  const picked = inArea.find((t) => t.id === pickedId) ?? inArea[0];
  const bot = picked ? botOf(picked) : undefined;

  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const measure = () => {
    const el = row.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  };
  useEffect(measure, []);

  const chooseArea = (next: Area) => {
    setArea(next);
    setPickedId(TEMPLATES.find((t) => t.area === next)?.id);
  };

  return (
    <section aria-labelledby="jobs" className="px-4 pb-28 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 id="jobs" className="display max-w-3xl text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.02] text-ink">
          A gofer for every job.
        </h2>
        <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-ink-soft">
          Start from one of {TEMPLATES.length} ready-made gofers, each with its own instructions, schedule and apps. Or describe your own.
        </p>

        <div className="relative mt-10">
          <div
            ref={row}
            role="tablist"
            aria-label="Kind of work"
            onScroll={measure}
            className="-mx-4 flex snap-x gap-2 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden"
          >
            {AREAS.map((a) => (
              <button
                key={a}
                type="button"
                role="tab"
                aria-selected={a === area}
                onClick={() => chooseArea(a)}
                className={`min-h-11 shrink-0 snap-start rounded-full px-4 text-[15px] font-medium whitespace-nowrap transition-colors focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink ${
                  a === area ? "bg-ink text-paper" : "bg-white text-ink-soft shadow-[0_0_0_1px_rgb(27_27_24/0.08)] hover:text-ink"
                }`}
              >
                {AREA_LABEL[a] ?? a}
              </button>
            ))}
          </div>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 -left-4 w-10 bg-linear-to-r from-paper to-transparent transition-opacity sm:hidden ${edges.start ? "opacity-0" : "opacity-100"}`}
          />
          <div
            className={`pointer-events-none absolute inset-y-0 -right-4 flex w-24 items-start justify-end bg-linear-to-l from-paper from-40% to-transparent pr-4 transition-opacity sm:hidden ${edges.end ? "opacity-0" : "opacity-100"}`}
          >
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => row.current?.scrollBy({ left: 220, behavior: "smooth" })}
              className="pointer-events-auto grid size-11 place-items-center rounded-full bg-ink text-paper shadow-[0_8px_20px_-8px_rgb(27_27_24/0.5)]"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ul aria-label={`${AREA_LABEL[area] ?? area} gofers`} className="flex min-w-0 flex-col gap-1 rounded-[32px] bg-white p-3 shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
            {inArea.map((t) => {
              const on = t.id === picked?.id;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPickedId(t.id)}
                    className={`flex w-full items-center gap-3.5 rounded-[22px] px-3 py-2.5 text-left transition-colors focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-ink ${
                      on ? "bg-paper-deep" : "hover:bg-paper"
                    }`}
                  >
                    <Face bot={botOf(t)} size={40} state={on ? "happy" : "idle"} />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold text-ink">{t.name}</span>
                      <span className="block truncate text-[14px] text-ink-soft">{t.description}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {picked && bot && (
            <article
              aria-live="polite"
              className="relative min-w-0 overflow-hidden rounded-[32px] p-7 transition-[background-color] duration-500 sm:p-10"
              style={{ background: `color-mix(in srgb, ${inkOf(bot)} 15%, #fff)` }}
            >
              <div key={picked.id} className="job-swap flex items-start gap-5">
                <Face bot={bot} size={88} state="happy" className="shrink-0" />
                <div className="min-w-0 pt-1">
                  <h3 className="display text-[clamp(1.6rem,3vw,2.2rem)] leading-[1.05] text-ink">{picked.name}</h3>
                  <p className="mt-1.5 text-[16px] leading-snug text-ink/75">{picked.description}</p>
                </div>
              </div>

              <p className="mt-7 max-w-[62ch] text-[16px] leading-relaxed text-ink">{addressed(picked.instructions)}</p>

              {picked.starters && picked.starters.length > 0 && (
                <div className="mt-7">
                  <p className="text-[13px] font-semibold text-ink/60">Try asking</p>
                  <div className="mt-2.5 flex flex-col items-end gap-2">
                    {picked.starters.slice(0, 3).map((line) => (
                      <p
                        key={line}
                        className="max-w-[85%] rounded-[18px] px-3.5 py-2 text-[15px] leading-snug text-white"
                        style={{ background: bubbleOf(bot) }}
                      >
                        {asked(line)}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {(picked.routines.length > 0 || picked.connectors.length > 0) && (
                <dl className="mt-8 grid gap-5 border-t border-ink/10 pt-6 sm:grid-cols-2">
                  {picked.routines.length > 0 && (
                    <div>
                      <dt className="text-[13px] font-semibold text-ink/60">Runs on its own</dt>
                      {picked.routines.map((r) => (
                        <dd key={r.name} className="mt-1 text-[15px] text-ink">
                          {r.name}
                        </dd>
                      ))}
                    </div>
                  )}
                  {picked.connectors.length > 0 && (
                    <div>
                      <dt className="text-[13px] font-semibold text-ink/60">Connected apps</dt>
                      <dd className="mt-2 flex flex-wrap gap-1.5">
                        {picked.connectors.map((c) => (
                          <span key={c} className="inline-flex items-center gap-1.5 rounded-full bg-white py-1 pr-3 pl-2 text-[13px] font-medium text-ink shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
                            <ConnectorLogo id={c} />
                            {APP_LABEL[c] ?? c}
                          </span>
                        ))}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
