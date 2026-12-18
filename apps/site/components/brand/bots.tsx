"use client";

import type { AvatarState } from "@heygofer/ui/avatar";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { avatarColors } from "@heygofer/ui/tokens";
import { BOTS, bubbleOf, inkOf, type SiteBot } from "@/components/brand/crew";

export { BOTS, bubbleOf, inkOf, type SiteBot };

const BotAvatarView = lazy(async () => ({ default: (await import("@heygofer/ui/avatar")).BotAvatarView }));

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
  const host = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: "300px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const blank = <span aria-hidden style={{ display: "inline-block", verticalAlign: "middle", width: size, height: size }} />;

  return (
    <span ref={host} className={className} style={{ position: "relative", display: "inline-block", lineHeight: 0 }}>
      {near ? (
        <Suspense fallback={blank}>
          <BotAvatarView shape={bot.shape} color={bot.color} ink={inkOf(bot)} size={size} state={state} hasOutline={outline} />
        </Suspense>
      ) : (
        blank
      )}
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

