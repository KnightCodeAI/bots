import { LegalPage, type LegalSection } from "@/components/content/legal-page";
import { SUBPROCESSORS } from "@/content/subprocessors";
import { SITE } from "@/lib/site";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.subprocessors);

const SUMMARY = [
  "These are the companies that process data so the hosted HeyGofer can run.",
  "Each one gets only what it needs for its part of the service.",
  "Your AI provider is not on this list: you connect your own account, under its terms.",
  "A self-hosted HeyGofer uses only the services you set up yourself.",
];

const SECTIONS: LegalSection[] = [
  {
    title: "The list",
    body: (
      <table>
        <thead>
          <tr>
            <th scope="col">Company</th>
            <th scope="col">What for</th>
            <th scope="col">What it receives</th>
            <th scope="col">When</th>
          </tr>
        </thead>
        <tbody>
          {SUBPROCESSORS.map((processor) => (
            <tr key={processor.name}>
              <th scope="row">{processor.name}</th>
              <td>{processor.purpose}</td>
              <td>{processor.data}</td>
              <td>{processor.when}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ),
  },
  {
    title: "Services you connect yourself",
    body: (
      <p>
        Your AI provider, speech services, chat apps such as Telegram or Slack, and the apps you connect act for you, under their own
        terms. We pass them only what you or your bots send them.
      </p>
    ),
  },
  {
    title: "Changes to this list",
    body: (
      <p>
        We update this page before a new subprocessor starts receiving data. To ask about it, write to{" "}
        <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>.
      </p>
    ),
  },
];

export default function SubprocessorsPage() {
  return (
    <LegalPage
      page={PAGES.subprocessors}
      heading="Subprocessors."
      lede="The companies that help us run the hosted HeyGofer, what each one receives, and when."
      summary={SUMMARY}
      sections={SECTIONS}
    />
  );
}
