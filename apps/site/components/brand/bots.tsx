"use client";

import { type AvatarState, BotAvatarView } from "@heygofer/ui/avatar";
import { avatarColors } from "@heygofer/ui/tokens";
import { BOTS, bubbleOf, inkOf, type SiteBot } from "@/components/brand/crew";

export { BOTS, bubbleOf, inkOf, type SiteBot };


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
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className={className}>
      <rect width="100" height="100" rx="23" fill="#00ba69" />
      <path d="M50 16C67 16 80 20.5 80 32C80 55 71.5 74 54 80.5L35 90L38.5 78.5C26 71.5 20 54 20 32C20 20.5 33 16 50 16Z" fill="#fafaf7" />
      <rect x="44" y="34" width="8.5" height="20" rx="4.25" fill="#1b1b18" />
      <rect x="60" y="34" width="8.5" height="20" rx="4.25" fill="#1b1b18" />
    </svg>
  );
}
