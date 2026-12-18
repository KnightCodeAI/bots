"use client";

import "@heygofer/ui/styles.css";
import { createApiClient, createFakeBackend, defaultSeed, type FakeSeed, type Note, realtimeClock, seedFrom } from "@heygofer/protocol";
import { TEMPLATES } from "@heygofer/protocol/templates";
import { BotsApp, routeInMemory } from "@heygofer/ui";
import { useEffect, useState } from "react";
import { replyTo } from "@/components/demo/replies";

const GOFER = "chief";
const BOOKING = "Find us a quiet table for 4 on Friday on Lupa's website";
const BOOKED =
  "Booked. Lupa had a corner table for 4 at 8:15 PM on Friday, so I took it. The confirmation is in your email, and Inbox has a reply waiting for your OK.";

const SCRUB: [RegExp, string][] = [
  [/Raghav/g, "Alex"],
  [/raghav/g, "alex"],
  [/KnightCode/g, "Acme"],
  [/knightcode/g, "acme"],
  [/\bHe prefers\b/g, "Alex prefers"],
];

const LOGO_FILES: Record<string, string> = { teams: "microsoft_teams", "search-console": "google_search_console", buffer: "", workday: "", bigquery: "googlebigquery" };

const logoOf = (id: string) => {
  const file = LOGO_FILES[id] ?? id.replaceAll("-", "");
  return file && `/logos/apps/${file}.webp`;
};

const remembered = (name: string, description: string, body: string, ageDays: number): Note => ({
  name,
  description,
  type: "preference",
  body,
  updatedAt: Date.now() - ageDays * 86_400_000,
  shared: false,
  outside: false,
});

function demoSeed(): FakeSeed {
  const seed = defaultSeed();
  seed.templates = TEMPLATES;
  for (const app of seed.catalog) app.icon = logoOf(app.id);
  seed.notes[GOFER] = [
    remembered("seat", "aisle seat, always", "Book aisle seats on every flight.", 0),
    remembered("dana", "Dana signs off on anything over $500", "Dana approves any spend over $500.", 2),
    remembered("calls", "no calls before 10 AM", "Never schedule calls before 10 AM.", 6),
    remembered("dinner", "quiet places for dinner", "Prefers quiet restaurants with a corner table.", 11),
  ];
  for (const bot of seed.bots) {
    if (bot.id === GOFER) Object.assign(bot, { name: "Gofer", main: true, pinned: true });
    else if (bot.main) Object.assign(bot, { main: false, pinned: false });
  }
  const text = SCRUB.reduce((json, [pattern, to]) => json.replace(pattern, to), JSON.stringify(seed));
  return seedFrom(JSON.parse(text) as Partial<FakeSeed>);
}

function startDemo() {
  const fake = createFakeBackend(demoSeed(), { clock: realtimeClock() });
  const answer = (botId: string, text: string) => {
    fake.state.replies[botId] = text === BOOKING ? BOOKED : replyTo(text);
  };
  const connect = () => {
    const socket = fake.connect();
    const send = socket.send.bind(socket);
    socket.send = (data: string) => {
      const frame = JSON.parse(data) as { type?: string; botId?: string; text?: string };
      if (frame.type === "submit" && frame.botId && frame.text) answer(frame.botId, frame.text);
      send(data);
    };
    return socket;
  };
  const play = () => {
    const socket = fake.connect();
    answer(GOFER, BOOKING);
    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({ type: "auth", ticket: "demo" }));
      socket.send(JSON.stringify({ type: "submit", botId: GOFER, text: BOOKING, requestId: "demo-booking" }));
    });
  };
  routeInMemory(`/bots/${GOFER}`);
  return { api: createApiClient(fake.fetch, location.origin), connect, play };
}

export default function Run() {
  const [demo] = useState(startDemo);
  useEffect(() => {
    const timer = window.setTimeout(demo.play, 1400);
    return () => window.clearTimeout(timer);
  }, [demo]);
  return <BotsApp api={demo.api} connect={demo.connect} platform="desktop" />;
}
