import type { AvatarColorName, AvatarShape } from "@heygofer/protocol";
import { avatarColors, userBubbleColors } from "@heygofer/ui/tokens";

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
