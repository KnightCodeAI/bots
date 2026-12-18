export type Release = { date: string; title: string; changes: readonly string[] };

export const RELEASES: readonly Release[] = [
  {
    date: "2026-12-18",
    title: "Security update for self-hosted servers",
    changes: [
      "HeyGofer 0.1.1 fixes a critical flaw in Node.js (CVE-2026-143945). If you run your own server, upgrade now.",
      "A message from a chat app gets an answer from the backup model, or a short note, when the first model fails.",
      "Charts with Hindi text are drawn as pictures in chat apps.",
      "The desktop app can use any HeyGofer server and opens the browser to add a passkey. On Windows it updates itself from this version on.",
      "Computers on E2B work with your own E2B key on your own server.",
    ],
  },
  {
    date: "2026-12-15",
    title: "HeyGofer is open source",
    changes: [
      "HeyGofer's code is public under the GNU AGPL, version 3: run it, change it and share it.",
      "A new app icon: your gofer's face, as a speech bubble.",
      "The app, sign-in mail, chat app notices and help now say HeyGofer everywhere.",
    ],
  },
  {
    date: "2026-12-14",
    title: "Self-hosting, version one",
    changes: [
      "Install HeyGofer on your own server with one command, from published images, with no clone.",
      "Deploy a personal instance to Railway with a button.",
      "Every server setting now lives in one .env file, grouped by area, with a switch for each service you can choose.",
      "Sign in to a fresh server with no OAuth app or mail service: the sign-in code goes to the server's log.",
      "A server with no payment key charges nothing, so its computers start straight away.",
    ],
  },
  {
    date: "2026-12-13",
    title: "Your own screen on every desktop",
    changes: [
      "Gofers can see and use your screen on macOS and Linux too, through the desktop app, not only on Windows.",
      "Charts draw Greek, Chinese, Japanese, Korean and Arabic text.",
      "Apps that ask for more than one key field connect properly.",
      "When an AI provider's sign-in asks a question, your gofer asks you.",
    ],
  },
  {
    date: "2026-12-12",
    title: "Safer sign-ins",
    changes: [
      "A saved login is matched to its site by the Public Suffix List, so a login for one site on a shared host is never offered to another.",
      "Each saved voice remembers which speech service it belongs to.",
      "Every routine keeps its own colour.",
      "Importing a gofer with a broken skill file drops only that file and tells you which.",
    ],
  },
  {
    date: "2026-12-11",
    title: "Texts like a teammate",
    changes: [
      "Gofers write in short bubbles, like a person texting, instead of one long reply.",
      "A gofer can react with an emoji and say nothing when no answer is needed, in Telegram, Slack, WhatsApp and iMessage.",
      "Connect iMessage through Photon, with no Mac needed.",
      "WhatsApp gets pictures, and Slack shows people's names faster.",
      "Two messages sent close together get one answer, not two.",
    ],
  },
  {
    date: "2026-12-10",
    title: "Routines that remember, and answers with a tap",
    changes: [
      "Answer a gofer's question or approval with a tap in Telegram, Slack or WhatsApp.",
      "Ask several questions in one card.",
      "A gofer can set up routines that run when something happens in a connected app.",
      "A routine remembers what it already reported, and each run shows what it cost.",
      "See which sites a gofer's browser is signed in to, and sign it out.",
      "Download your model use as a CSV, and ask a gofer where your spending goes.",
      "An archived gofer runs no routines and sends no notifications.",
    ],
  },
  {
    date: "2026-12-09",
    title: "Voice, computer use and a cleaner chat",
    changes: [
      "Improvements to voice, to using the gofer's computer, to the vault and to routines.",
      "A cleaner chat view.",
    ],
  },
];
