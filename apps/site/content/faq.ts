import { PLAN } from "@/content/pricing";
import { LAUNCHED } from "@/lib/site";

export const COST = [
  "What does it cost?",
  `HeyGofer is open source, so running it on your own server is free. The hosted plan is $${PLAN.price} a month${LAUNCHED ? "" : " and is on a waitlist for now"}. Either way it runs on your own AI provider account, and that provider bills you for model use.`,
] as const;

export const FAQ = [
  [
    "What is HeyGofer?",
    "HeyGofer is an open source AI personal assistant. Each assistant is called a gofer. It has its own chat, memory and files, and works on a computer in the cloud. Message it what you need; it does the work and tells you when it is done or needs you.",
  ],
  [
    "How is it different from a chatbot?",
    "It acts. A chatbot tells you how to do something. A gofer has a computer to work on, so it opens the site, signs in, does the job and reports back.",
  ],
  [
    "Does it act without asking me?",
    "You choose. It can ask before every change, ask only about anything risky or off-task, or act on its own for errands you started. An approval covers one exact action, once, and nothing it reads in an email or on a web page can give it more permission.",
  ],
  [
    "Can it spend my money?",
    "Not without you. Its browser stops at the step that places an order until you confirm that purchase, whatever approval mode you use. Your yes counts for ten minutes in that one shop, and ends once the order is placed.",
  ],
  [
    "Does the AI see my passwords?",
    "No. Saved logins are filled in for it, only on the site they belong to, and are never shown to the model.",
  ],
  [
    "What happens when I close my laptop?",
    "Nothing changes. Your gofer works on a computer in the cloud and sends you a notification when it needs you.",
  ],
  [
    "Which AI does it run on?",
    "Your own. Connect your AI provider account and your gofer runs on it, so model use is billed by your provider at their price.",
  ],
  [
    "Which apps can it use?",
    "Mail, calendar, code, files and a long list of others, plus any MCP server or API you add yourself. Each bot uses only the apps you turn on for it.",
  ],
  [
    "Is HeyGofer open source?",
    "Yes. The code is public under the GNU AGPL, version 3, and you can run it on your own server for free. The hosted plan runs the same code, for when you would rather not run a server.",
  ],
  COST,
  [
    "Where can I message it?",
    "In the web and desktop apps, by email, and from Slack, Telegram, WhatsApp, Discord, Microsoft Teams or Google Chat. iMessage works through Photon with no Mac needed, or through BlueBubbles on your own Mac.",
  ],
] as const;
