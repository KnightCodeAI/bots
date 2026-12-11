import { ContentPage, Prose } from "@/components/content/content-page";
import { PlanCards } from "@/components/home/pricing";
import { PLAN } from "@/content/pricing";
import { JsonLd } from "@/seo/json-ld";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";
import { faqPage, graph, product } from "@/seo/structured-data";

export const metadata = pageMetadata(PAGES.pricing);

const QUESTIONS = [
  [
    "Do I pay for the AI separately?",
    "Yes. Your gofer runs on your own AI provider account, such as OpenAI, Anthropic, Google or OpenRouter. The provider bills you directly at its own price, and none of that money passes through HeyGofer.",
  ],
  [
    "What counts as computer time?",
    "Time your gofer's cloud computer is awake, counted in five-minute blocks. It wakes when a bot needs it or you open it, and sleeps after ten idle minutes.",
  ],
  [
    "What happens at my spending limit?",
    "Work that would go past it stops and your gofer tells you. Chat keeps working, and you can raise the limit or top up whenever you like.",
  ],
  [
    "What uses credits?",
    `Computer time past the ${PLAN.includedHours} included hours, heavy use of some connected apps, and linked bank accounts. Credits are bought in top-ups from $${PLAN.creditsFrom}.`,
  ],
  [
    "Can I cancel any time?",
    "Yes. Cancelling stops the next charge, and the plan keeps working until the end of the month you paid for. The refund policy has the details.",
  ],
  [
    "What happens to my data if I stop paying?",
    "You can still sign in, read your history and export it. Your bots stop working until you subscribe again.",
  ],
] as const;

export default function PricingPage() {
  return (
    <ContentPage
      page={PAGES.pricing}
      heading={`One plan. $${PLAN.price} a month.`}
      lede={`Everything HeyGofer does, for one price. Try it free for ${PLAN.trialDays} days with ${PLAN.trialHours} hours of computer time.`}
    >
      <JsonLd data={graph(product, faqPage(QUESTIONS))} />
      <PlanCards />
      <div className="mt-20 grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <Prose>
          <h2>What the plan includes</h2>
          <ul>
            <li>
              <strong>{PLAN.includedHours} hours a month</strong> on your gofer&rsquo;s own cloud computer, where it browses, signs in
              and fills in forms.
            </li>
            <li>
              <strong>{PLAN.storageGb} GB</strong> for files and downloads.
            </li>
            <li>Routines, memory, group chats, pages and every chat app it can text you on.</li>
            <li>Approvals, the password vault and spending limits on every account.</li>
          </ul>
          <p>
            How each of these is kept safe is on the <a href="/security">security page</a>. Cancelling and refunds are covered
            by the <a href="/refunds">refund policy</a>.
          </p>
        </Prose>
        <Prose>
          <h2>Pricing questions</h2>
          {QUESTIONS.map(([question, answer]) => (
            <div key={question}>
              <h3>{question}</h3>
              <p>{answer}</p>
            </div>
          ))}
        </Prose>
      </div>
    </ContentPage>
  );
}
