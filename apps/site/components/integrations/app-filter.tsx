"use client";

import { useState } from "react";

const cssString = (value: string) => value.replace(/[^a-z0-9 ]/g, (char) => `\\${char.codePointAt(0)?.toString(16)} `);

const chip =
  "inline-flex min-h-9 items-center rounded-full px-3.5 text-[14px] font-medium shadow-[0_0_0_1px_rgb(27_27_24/0.08)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export function AppFilter({ list, groups }: { list: string; groups: readonly string[] }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const words = query.trim().toLowerCase();
  const match = `${words ? `[data-name*="${cssString(words)}"]` : ""}${group ? `[data-group="${cssString(group.toLowerCase())}"]` : ""}`;
  return (
    <>
      {match && <style>{`#${list} li:not(${match}){display:none}#${list}:not(:has(li${match})) [data-empty]{display:block}`}</style>}
      <div role="search" className="relative max-w-xl">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 fill-none stroke-ink-mute stroke-[1.8]">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search apps"
          aria-label="Search apps"
          autoComplete="off"
          spellCheck={false}
          className="h-14 w-full rounded-2xl bg-white pr-4 pl-12 text-[17px] text-ink shadow-[0_0_0_1px_rgb(27_27_24/0.1),0_12px_32px_-18px_rgb(27_27_24/0.3)] outline-none placeholder:text-ink-mute focus-visible:shadow-[0_0_0_2px_rgb(27_27_24/0.8)]"
        />
      </div>
      <div role="group" aria-label="Filter apps by kind" className="mt-5 flex flex-wrap gap-2">
        {["", ...groups].map((name) => (
          <button
            key={name || "all"}
            type="button"
            aria-pressed={group === name}
            onClick={() => setGroup(name)}
            className={`${chip} ${group === name ? "bg-ink text-white" : "bg-white text-ink-soft hover:text-ink"}`}
          >
            {name || "All"}
          </button>
        ))}
      </div>
    </>
  );
}
