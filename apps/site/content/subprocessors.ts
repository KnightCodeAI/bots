export type Subprocessor = { name: string; purpose: string; data: string; when: string };

export const SUBPROCESSORS: readonly Subprocessor[] = [
  { name: "Railway", purpose: "Hosting, the database and file storage", data: "Everything the service stores", when: "Always" },
  { name: "E2B", purpose: "The cloud computers your bots work on", data: "What a bot does and keeps on its computer", when: "When a bot uses its computer" },
  { name: "Cloudflare", purpose: "Sending and receiving your bots' email", data: "Mail to and from your bots, sign-in codes", when: "When mail is sent or received" },
  { name: "Composio", purpose: "Connections to many of the apps in the catalog", data: "The app calls a bot makes, and their results", when: "When you connect an app through it" },
  { name: "Exa", purpose: "Web search", data: "The search a bot runs", when: "When a bot searches the web" },
  { name: "Google and GitHub", purpose: "Signing in", data: "Your name, email address and account id", when: "If you choose to sign in with them" },
  { name: "PostHog", purpose: "Counting visits to heygofer.app", data: "Pages viewed, the referring site, clicks, browser and country", when: "When you visit the website" },
  { name: "Stripe", purpose: "Taking payment for your plan and credits", data: "Billing details and payment history", when: "When you pay" },
];
