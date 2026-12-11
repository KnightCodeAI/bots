export type PageSeo = {
  path: "/" | `/${string}`;
  title: string;
  description: string;
  share?: { title: string; description: string };
  indexed?: false;
};

export const PAGES = {
  home: {
    path: "/",
    title: "HeyGofer: an AI helper you text to run your errands",
    description:
      "Text your gofer from iMessage, WhatsApp, Telegram or Slack. It has its own computer, signs in to sites, books, chases and fills forms, and asks before it pays.",
    share: {
      title: "Text a gofer. It runs the errand.",
      description: "An AI helper with its own computer. Text it from the chat app you already use and it gets the errand done.",
    },
  },
  demo: {
    path: "/demo",
    title: "App demo",
    description: "The HeyGofer app running in your browser with sample data: chats, approvals, routines and the bot's own computer.",
    indexed: false,
  },
} as const satisfies Record<string, PageSeo>;

export const indexedPages = (): PageSeo[] => Object.values<PageSeo>(PAGES).filter((page) => page.indexed !== false);
