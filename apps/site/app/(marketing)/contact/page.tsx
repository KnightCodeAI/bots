import { BOTS } from "@/components/brand/crew";
import { Icon } from "@/components/brand/icons";
import { ToneCard } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { APP_URL, LAUNCHED, SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.contact);

const link = "font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2 focus-visible:outline-[3px] focus-visible:outline-ink";

const mailto = (subject: string) => `mailto:${SITE.supportEmail}?subject=${encodeURIComponent(subject)}`;

function EmailButton({ subject }: { subject: string }) {
  return (
    <a
      href={mailto(subject)}
      className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-ink shadow-[0_0_0_1px_rgb(27_27_24/0.06)] transition-[rotate] duration-200 hover:-rotate-2 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <Icon name="envelope" className="size-4" />
      Email us
    </a>
  );
}

export default function ContactPage() {
  return (
    <ContentPage
      heading="Get in touch."
      lede="Every message is read by a person: the one who builds HeyGofer. Pick the topic closest to yours so it lands in the right place."
    >
      <a
        href={`mailto:${SITE.supportEmail}`}
        className="sticker-edge inline-flex min-h-14 items-center gap-3 rounded-full bg-marker px-6 text-[clamp(1.05rem,2.4vw,1.35rem)] font-semibold text-ink transition-[rotate] duration-200 hover:-rotate-1 focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-ink"
      >
        <Icon name="envelope" className="size-5" />
        {SITE.supportEmail}
      </a>

      <div className="mt-16 grid gap-4 sm:grid-cols-2">
        <ToneCard tone="sky" bot={BOTS.gofer} title="Help with your account">
          Tell us the email you sign in with and what happened. If something went wrong in a chat, the bot&rsquo;s name and
          roughly when it happened help a lot.
          {LAUNCHED && (
            <>
              {" "}Billing, approvals and connected apps all live in{" "}
              <a href={APP_URL} className={link}>
                the app&rsquo;s settings
              </a>
              , too.
            </>
          )}
          <div>
            <EmailButton subject="Help with my account" />
          </div>
        </ToneCard>
        <ToneCard tone="mint" bot={BOTS.analyst} title="Billing and refunds">
          Send us the email address on your account. How cancelling and refunds work is in the{" "}
          <a href="/refunds" className={link}>
            refund policy
          </a>
          .
          <div>
            <EmailButton subject="Billing question" />
          </div>
        </ToneCard>
        <ToneCard tone="lilac" bot={BOTS.researcher} title="Privacy requests">
          To see, export, correct or delete your data, write from the address on your account. The{" "}
          <a href="/privacy" className={link}>
            privacy policy
          </a>{" "}
          explains what we hold and your rights.
          <div>
            <EmailButton subject="Privacy request" />
          </div>
        </ToneCard>
        <ToneCard tone="peach" bot={BOTS.reviewer} title="Security reports">
          Found a vulnerability? Send the details, and please give us time to fix it before sharing it. More on the{" "}
          <a href="/security" className={link}>
            security page
          </a>
          .
          <div>
            <EmailButton subject="Security report" />
          </div>
        </ToneCard>
      </div>
    </ContentPage>
  );
}
