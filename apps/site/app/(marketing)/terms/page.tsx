import { LegalPage, type LegalSection } from "@/components/content/legal-page";
import { PLAN } from "@/content/pricing";
import { SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.terms);

const email = <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>;

const SUMMARY = [
  "You must be 18 or older, and you’re responsible for what your bots do within the permissions you set.",
  "You own your content. We use it only to run the service for you.",
  `The plan is $${PLAN.price} a month after a ${PLAN.trialDays}-day free trial, and you can cancel any time.`,
  "Don’t use HeyGofer for anything illegal, abusive or harmful.",
  "These terms are governed by the laws of India.",
];

const SECTIONS: LegalSection[] = [
  {
    title: "1. Who we are",
    body: (
      <>
        <p>
          HeyGofer (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is run by an independent developer based in India. These terms cover
          heygofer.app, the HeyGofer apps and the service behind them (&ldquo;the service&rdquo;). You can reach us at {email}.
        </p>
      </>
    ),
  },
  {
    title: "2. Your account",
    body: (
      <>
        <ul>
          <li>You must be at least 18 years old and able to enter into a binding contract.</li>
          <li>Give accurate sign-up details, keep your sign-in secure, and tell us if you think someone else has used it.</li>
          <li>You are responsible for everything done through your account, including by your bots and your API keys.</li>
        </ul>
      </>
    ),
  },
  {
    title: "3. What your gofer does for you",
    body: (
      <>
        <p>
          HeyGofer gives you AI helpers (&ldquo;bots&rdquo;) that act on your behalf: they browse the web, use apps you connect,
          send messages and, when you confirm, buy things on websites. You decide what they may do through your approval settings,
          routines, connected apps and spending limits.
        </p>
        <ul>
          <li>
            Actions your bots take within the permissions you set, or that you approve, are your actions. You are responsible
            for them, including messages sent and purchases made in your name.
          </li>
          <li>
            AI makes mistakes. Check important results before relying on them, and don&rsquo;t use the service for decisions
            where an error could cause serious harm, such as medical, legal or financial decisions, without a qualified
            person&rsquo;s review.
          </li>
          <li>
            When your bots use other services (your AI provider, connected apps, websites, chat apps, merchants), those
            services&rsquo; own terms apply to you, and you are responsible for following them.
          </li>
        </ul>
      </>
    ),
  },
  {
    title: "4. Your AI provider account",
    body: (
      <>
        <p>
          Your bots run on AI provider accounts that you connect. The provider bills you directly for model use, and we are not
          responsible for its charges, availability or terms.
        </p>
      </>
    ),
  },
  {
    title: "5. Acceptable use",
    body: (
      <>
        <p>Don&rsquo;t use HeyGofer, or let your bots be used, to:</p>
        <ul>
          <li>break the law or anyone&rsquo;s rights, including privacy and intellectual property rights;</li>
          <li>send spam, harass, deceive or impersonate people;</li>
          <li>get into accounts, systems or data you aren&rsquo;t allowed to access;</li>
          <li>create or spread malware, or attack or overload any service, including ours;</li>
          <li>get around our limits, billing or security controls, or resell the service without our written permission;</li>
          <li>make child sexual abuse material, or content that promotes violence or terrorism.</li>
        </ul>
        <p>
          We may suspend or close accounts that break these rules, and we&rsquo;ll tell you why unless the law or safety
          prevents it.
        </p>
      </>
    ),
  },
  {
    title: "6. Your content",
    body: (
      <>
        <p>
          You own what you put into HeyGofer and what your bots make for you. You give us permission to store, process and
          transmit it only as needed to run the service for you. We don&rsquo;t train AI models on it. How we handle personal
          data is in the <a href="/privacy">privacy policy</a>.
        </p>
      </>
    ),
  },
  {
    title: "7. Plans, credits and payment",
    body: (
      <>
        <ul>
          <li>
            The plan costs ${PLAN.price} a month, after a {PLAN.trialDays}-day free trial. It renews every month until you
            cancel. Prices may differ by country and may include or exclude tax as shown at checkout.
          </li>
          <li>
            Credits pay for usage beyond the plan, such as extra computer time. They are prepaid, are not cash, and can&rsquo;t
            be transferred.
          </li>
          <li>
            Payments are processed by our payment provider, and its terms also apply. If a payment fails, we may pause paid
            features until it succeeds.
          </li>
          <li>
            We may change prices. We&rsquo;ll tell you at least 30 days before a change affects you, and it applies from your
            next renewal.
          </li>
          <li>
            Cancelling and refunds are covered by the <a href="/refunds">refund and cancellation policy</a>, which is part of
            these terms.
          </li>
        </ul>
      </>
    ),
  },
  {
    title: "8. Changes to the service",
    body: (
      <>
        <p>
          HeyGofer is a young product and will change. We may add, change or remove features. If we remove something you rely
          on in a way that matters, we&rsquo;ll try to give you notice. We aim to keep the service available but don&rsquo;t
          promise it will always be uninterrupted or free of errors.
        </p>
      </>
    ),
  },
  {
    title: "9. Ending your account",
    body: (
      <>
        <p>
          You can stop using HeyGofer and delete your account at any time. We may suspend or end your access if you break these
          terms, if your payment fails, or if we stop offering the service; where we can, we&rsquo;ll give you notice and a
          chance to export your data first.
        </p>
      </>
    ),
  },
  {
    title: "10. Disclaimers",
    body: (
      <>
        <p>
          The service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. To the extent the law allows, we make no
          promises beyond those in these terms, including about the accuracy of what your bots produce or the results of actions
          they take.
        </p>
      </>
    ),
  },
  {
    title: "11. Limit of liability",
    body: (
      <>
        <p>
          To the extent the law allows, we aren&rsquo;t liable for indirect or consequential losses, such as lost profits, lost
          data or lost opportunities, or for losses caused by your bots acting within permissions you set or approved. Our total
          liability to you for any claim is limited to the amount you paid us in the 12 months before the claim. Nothing in these
          terms limits liability that can&rsquo;t be limited by law, and nothing takes away rights you have as a consumer where
          you live.
        </p>
      </>
    ),
  },
  {
    title: "12. Changes to these terms",
    body: (
      <>
        <p>
          We may update these terms. If a change is significant, we&rsquo;ll tell you by email or in the app before it takes
          effect. If you keep using HeyGofer after that, the new terms apply; if you don&rsquo;t agree, you can cancel and delete
          your account.
        </p>
      </>
    ),
  },
  {
    title: "13. Law and disputes",
    body: (
      <>
        <p>
          These terms are governed by the laws of India. If you have a problem, please email us first at {email}; most things
          can be sorted out that way.
        </p>
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      page={PAGES.terms}
      heading="Terms of service"
      lede="The agreement between you and HeyGofer when you use the service. Please read it: by creating an account, you accept it."
      summary={SUMMARY}
      sections={SECTIONS}
    />
  );
}
