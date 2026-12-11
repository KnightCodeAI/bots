import { ContentPage, Prose } from "@/components/content/content-page";
import { SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.security);

export default function SecurityPage() {
  return (
    <ContentPage
      page={PAGES.security}
      heading="Your gofer works for you, and only within what you allow."
      lede="A helper that signs in to your accounts and can pay for things has to earn that trust. Here is how HeyGofer keeps you in control."
    >
      <Prose>
        <h2>It asks before it acts</h2>
        <p>
          Before your gofer changes anything outside its chat, such as sending an email, posting, editing a file in an app or
          paying, it follows the approval mode you choose:
        </p>
        <ul>
          <li>
            <strong>Ask:</strong> it asks before every change.
          </li>
          <li>
            <strong>Auto:</strong> a reviewer model you pick lets on-task actions that can be undone go through, and asks you
            about the rest.
          </li>
          <li>
            <strong>Never ask:</strong> it acts on its own, but only on errands you started yourself and within a routine&rsquo;s
            limits.
          </li>
        </ul>
        <p>
          An approval covers one exact action, once. You can also keep lists of tools and sites to always allow, always ask
          about, or block. A blocked action is refused in every mode, and an app action that deletes something asks first even
          when that app&rsquo;s other changes run on their own.
        </p>

        <h2>Nothing it reads can give it more permission</h2>
        <p>
          Emails, web pages, webhooks, other people&rsquo;s messages and other bots are treated as outside text. They can tell
          your gofer what is going on, but they can never widen what it is allowed to do. Work started by outside text stays
          within that routine&rsquo;s limits and asks you about anything else. This is what stops a cleverly written email from
          talking your gofer into forwarding your files.
        </p>

        <h2>Your passwords never reach the AI</h2>
        <p>
          Saved logins and cards live in your vault. When your gofer signs in somewhere, the login is filled in for it, only on
          the site it belongs to, and the AI model never sees it. When you show your gofer how to do a task, anything you type
          into a password field is never recorded.
        </p>
        <p>
          Everything in the vault is encrypted with AES-256-GCM, using a separate key for each account. Those keys are
          themselves encrypted with a master key that is never stored alongside your data.
        </p>

        <h2>Payments you approve with your passkey</h2>
        <p>
          In the US, you can link a wallet so your gofer can buy things for you. Each bot gets its own limit per purchase and per
          month, and a purchase over the limit is refused. Every purchase asks you first and is approved with your passkey for
          that exact merchant, item and amount. Your gofer then pays with a single-use card made just for that purchase, and card
          numbers never appear in chat, logs or screenshots.
        </p>

        <h2>Its own computer, kept apart</h2>
        <p>
          Your gofer browses and works on its own cloud computer, not on yours. Each account has its own computer, and each bot
          on it is a separate user with its own browser profile. The computer sleeps when nothing is happening, and you can watch
          its screen or take over at any time.
        </p>

        <h2>Apps only where you turn them on</h2>
        <p>
          Connecting an app doesn&rsquo;t hand it to every bot: each bot uses only the apps you turn on for it, and asks before
          using a new one. For each app you decide whether reading and changing things run on their own, need approval, or are
          off.
        </p>

        <h2>Your AI, your account</h2>
        <p>
          Your gofer runs on your own AI provider account, so your conversations go to the provider you chose, under its terms.
          HeyGofer does not train AI models on your data.
        </p>

        <h2>API keys with narrow reach</h2>
        <p>
          Keys for scripts and other agents are shown once, reach only the bots you pick, and can be read-only. A key can never
          answer an approval, read your vault or change a setting, and you can revoke it at any time.
        </p>

        <h2>Report a security problem</h2>
        <p>
          If you think you&rsquo;ve found a vulnerability, email <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>{" "}
          with the details. Please give us a chance to fix it before telling anyone else. How we handle personal data is in the{" "}
          <a href="/privacy">privacy policy</a>.
        </p>
      </Prose>
    </ContentPage>
  );
}
