"use client";

import { type AvatarState, BotAvatarView } from "@bots/ui/avatar";
import type { AvatarColorName, AvatarShape } from "@bots/protocol";
import { avatarColors, userBubbleColors } from "@bots/ui/tokens";

export type SiteBot = { name: string; role?: string; shape: AvatarShape; color: AvatarColorName; manager?: boolean };

export const BOTS = {
  gofer: { name: "Gofer", role: "Chief of Staff", shape: "shield", color: "green", manager: true },
  inbox: { name: "Inbox", role: "Triages email and drafts replies", shape: "cloud", color: "orange" },
  reviewer: { name: "Reviewer", role: "Reviews pull requests", shape: "hex", color: "blue" },
  researcher: { name: "Researcher", role: "Finds sources and compares options", shape: "gem", color: "violet" },
  designer: { name: "Designer", role: "Makes banners, decks and videos", shape: "star", color: "yellow" },
  social: { name: "Social", role: "Plans and schedules posts", shape: "flower", color: "magenta" },
  analyst: { name: "Analyst", role: "Tracks your metrics", shape: "pebble", color: "cyan" },
} satisfies Record<string, SiteBot>;

export const inkOf = (bot: SiteBot) => avatarColors.light[bot.color];
export const bubbleOf = (bot: SiteBot) => {
  const bubbles: Record<string, string> = userBubbleColors.light;
  return bubbles[bot.color] ?? bubbles.default;
};

export function Face({
  bot,
  size,
  state,
  outline,
  className,
}: {
  bot: SiteBot;
  size: number;
  state?: AvatarState;
  outline?: boolean;
  className?: string;
}) {
  return (
    <span className={className} style={{ position: "relative", display: "inline-block", lineHeight: 0 }}>
      <BotAvatarView shape={bot.shape} color={bot.color} ink={inkOf(bot)} size={size} state={state} hasOutline={outline} />
      {bot.manager && (
        <svg
          viewBox="0 0 24 24"
          aria-hidden
          style={{
            position: "absolute",
            right: -size * 0.06,
            bottom: -size * 0.06,
            width: Math.max(10, size * 0.32),
            height: Math.max(10, size * 0.32),
            padding: Math.max(1, size * 0.03),
            borderRadius: "50%",
            background: avatarColors.light.yellow,
            boxShadow: "0 0 0 2px #fcfcfc",
            color: "#fff",
          }}
        >
          <path
            d="M12 5.13L14.23 9.65L19.23 10.38L15.61 13.9L16.47 18.87L12 16.53L7.53 18.87L8.39 13.9L4.77 10.38L9.77 9.65Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth={1.25}
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  );
}

export function GoferMark({ size, className }: { size: number; className?: string }) {
  return <Face bot={BOTS.gofer} size={size} className={className} />;
}
