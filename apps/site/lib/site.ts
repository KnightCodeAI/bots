export const SITE = {
  name: "HeyGofer",
  url: "https://heygofer.app",
  supportEmail: "support@heygofer.app",
  github: "https://github.com/KnightCodeAI/heygofer",
  license: "AGPL-3.0",
  summary:
    "An AI helper with its own computer in the cloud. Text it from the chat app you already use, and it signs in to your sites, gets the errand done and asks before it pays for anything.",
} as const;

export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.heygofer.app";
export const RAILWAY_DEPLOY = "https://railway.com/deploy/YXemcf";
