import { ContentPage, Prose } from "@/components/content/content-page";
import { APP_URL, SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.contact);

export default function ContactPage() {
  const email = <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>;
  return (
    <ContentPage
      page={PAGES.contact}
      heading="Get in touch."
      lede={
        <>
          Email{" "}
          <a
            href={`mailto:${SITE.supportEmail}`}
            className="font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2 focus-visible:outline-[3px] focus-visible:outline-ink"
          >
            {SITE.supportEmail}
          </a>{" "}
          and a person will read it.
        </>
      }
    >
      <Prose>
        <h2>Help with your account</h2>
        <p>
          Tell us the email address you sign in with and what happened. If something went wrong in a chat, the bot&rsquo;s name
          and roughly when it happened help a lot. You can also <a href={APP_URL}>sign in</a> and check Settings first: billing,
          approvals and connected apps all live there.
        </p>

        <h2>Billing and refunds</h2>
        <p>Email {email} with the email address on your account. How cancelling and refunds work is in the <a href="/refunds">refund policy</a>.</p>

        <h2>Privacy requests</h2>
        <p>
          To see, export, correct or delete your data, email {email} from the address on your account. The{" "}
          <a href="/privacy">privacy policy</a> explains what we hold and your rights.
        </p>

        <h2>Security reports</h2>
        <p>
          Found a vulnerability? Email {email} with the details, and please give us time to fix it before sharing it. More on
          the <a href="/security">security page</a>.
        </p>
      </Prose>
    </ContentPage>
  );
}
