import { FAQ } from "@/content/faq";
import { PLAN } from "@/content/pricing";
import { APP_URL, LAUNCHED, SITE } from "@/lib/site";
import { fullTitle } from "@/seo/metadata";
import { indexedPages } from "@/seo/pages";

const absolute = (path: string) => `${SITE.url}${path === "/" ? "" : path}`;

export function GET() {
  const lines = [
    `# ${SITE.name}`,
    "",
    `> ${SITE.summary}`,
    "",
    `Each helper is called a gofer. It works on a computer in the cloud, remembers what you tell it, runs routines on a schedule and can hand work to other gofers. It runs on your own AI provider account.`,
    "",
    `It is open source under the ${SITE.license} license (${SITE.github}). Anyone can run it on their own server: ${absolute("/self-host")}.`,
    "",
    "## Pages",
    "",
    ...indexedPages().map((page) => `- [${fullTitle(page)}](${absolute(page.path)}): ${page.description}`),
    LAUNCHED ? `- [Sign up or sign in](${APP_URL})` : `- The hosted version is on a waitlist. To join, email ${SITE.supportEmail}.`,
    "",
    "## Pricing",
    "",
    `- One plan: $${PLAN.price} a month, with a ${PLAN.trialDays}-day free trial (${PLAN.trialHours} computer hours).`,
    `- Includes ${PLAN.includedHours} hours a month on its own computer and ${PLAN.storageGb} GB for files.`,
    `- More computer time comes from credits, starting at $${PLAN.creditsFrom}. Model use is billed by your own AI provider.`,
    "",
    "## Questions",
    "",
    ...FAQ.flatMap(([question, answer]) => [`### ${question}`, "", answer, ""]),
    "## Contact",
    "",
    `- Support: ${SITE.supportEmail}`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
