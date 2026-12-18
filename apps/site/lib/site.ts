export const SITE = {
  name: "HeyGofer",
  url: "https://heygofer.app",
  supportEmail: "support@heygofer.app",
  github: "https://github.com/KnightCodeAI/heygofer",
  license: "AGPL-3.0",
  summary:
    "An open source AI personal assistant with its own computer in the cloud. Text it from the chat app you already use, and it signs in to your sites, gets the errand done and asks before it pays for anything.",
} as const;

const appOrigin = process.env.NEXT_PUBLIC_APP_URL;

export const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;

export const LAUNCHED = appOrigin !== undefined;

export const APP_URL = appOrigin ?? `mailto:${SITE.supportEmail}?subject=${encodeURIComponent("Join the HeyGofer waitlist")}`;

export const START = LAUNCHED ? "Get your gofer" : "Join the waitlist";
export const RAILWAY_DEPLOY = "https://railway.com/deploy/heygofer";
