import { LegalPage, type LegalSection } from "@/components/content/legal-page";
import { PLAN } from "@/content/pricing";
import { SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.refunds);

const email = <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>;

const SUMMARY = [
  "Every account starts with a 3-day free trial. Cancel before it ends and you pay nothing.",
  "Cancel any time. Your plan keeps working until the end of the month you paid for.",
  "Monthly payments and credits aren’t refunded, except for charges made by mistake or where the law requires it.",
];

const SECTIONS: LegalSection[] = [
  {
    title: "The free trial",
    body: (
      <>
        <p>
          Every new account starts with a {PLAN.trialDays}-day free trial that includes {PLAN.trialHours} hours of computer
          time. Cancel before the trial ends and you won&rsquo;t be charged.
        </p>
      </>
    ),
  },
  {
    title: "Cancelling",
    body: (
      <>
        <p>
          You can cancel any time in the app&rsquo;s billing settings. Cancelling stops the next charge, and your plan keeps
          working until the end of the month you&rsquo;ve paid for. After that, you can still sign in, read your history and
          export it.
        </p>
      </>
    ),
  },
  {
    title: "Refunds",
    body: (
      <>
        <p>
          Because the free trial lets you try HeyGofer before paying, we don&rsquo;t refund monthly plan payments, including
          for months you used only partly. Credits you&rsquo;ve bought aren&rsquo;t refundable either.
        </p>
        <p>We will always refund you if:</p>
        <ul>
          <li>you were charged by mistake, such as twice for the same month, or after you had cancelled;</li>
          <li>the law where you live gives you a right to a refund.</li>
        </ul>
      </>
    ),
  },
  {
    title: "Charges from others",
    body: (
      <>
        <p>
          Your AI provider bills you directly for model use, and purchases your gofer makes for you are paid to the merchant.
          Ask the provider or the merchant about refunds for those; we&rsquo;ll help where we can.
        </p>
      </>
    ),
  },
  {
    title: "How to ask",
    body: (
      <>
        <p>
          Email {email} from the address on your account within 30 days of the charge, with the date and amount. Approved
          refunds go back to the original payment method.
        </p>
      </>
    ),
  },
];

export default function RefundsPage() {
  return (
    <LegalPage
      page={PAGES.refunds}
      heading="Refunds and cancellation"
      lede={`Try HeyGofer free for ${PLAN.trialDays} days, cancel whenever you like, and know exactly what happens to your money.`}
      summary={SUMMARY}
      sections={SECTIONS}
    />
  );
}
