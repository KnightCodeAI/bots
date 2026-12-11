import { ContentPage, Prose } from "@/components/content/content-page";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.about);

export default function AboutPage() {
  return (
    <ContentPage
      page={PAGES.about}
      heading="A helper for the errands that eat your day."
      lede="HeyGofer gives you an AI helper with its own computer. You text it what you need, and it gets on with it."
    >
      <Prose>
        <h2>Why it exists</h2>
        <p>
          Most of a busy day goes on small errands: booking a table, chasing a reply, filling in the same form again, checking
          whether a parcel has moved. AI assistants can talk about these things, but they usually stop short of doing them.
        </p>
        <p>
          A gofer is built to finish the errand. It has its own computer in the cloud, so it can open sites, sign in, click
          through forms and keep going after you close your laptop. You talk to it from the chat app you already use, and it
          tells you when it&rsquo;s done or needs you.
        </p>

        <h2>What we care about</h2>
        <ul>
          <li>
            <strong>You stay in charge.</strong> Your gofer asks before it acts, in the way you choose, and nothing it reads can
            give it more permission. The <a href="/security">security page</a> explains how.
          </li>
          <li>
            <strong>Fair, simple pricing.</strong> One plan, and you bring your own AI provider account, so you pay the
            provider&rsquo;s price with nothing added. See <a href="/pricing">pricing</a>.
          </li>
          <li>
            <strong>Your data stays yours.</strong> You can export it at any time, and we don&rsquo;t train AI models on it. See
            the <a href="/privacy">privacy policy</a>.
          </li>
        </ul>

        <h2>Who builds it</h2>
        <p>
          HeyGofer is built and run by an independent developer based in India. There&rsquo;s no large team behind it, which
          means the person who reads your message is the person who builds the product. <a href="/contact">Say hello</a>.
        </p>
      </Prose>
    </ContentPage>
  );
}
