import { BOTS } from "@/components/brand/crew";
import { CallToAction, Section, ToneCard } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { AllApps } from "@/components/integrations/all-apps";
import { AppTile } from "@/components/integrations/app-tile";
import { ConnectSteps } from "@/components/integrations/connect-steps";
import { APP_COUNT } from "@/content/apps";
import { CATEGORIES, categoryId, INTEGRATIONS } from "@/content/integrations";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.integrations);

const chip =
  "inline-flex min-h-10 items-center rounded-full bg-white px-4 text-[15px] font-medium text-ink-soft shadow-[0_0_0_1px_rgb(27_27_24/0.08)] hover:text-ink focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export default function IntegrationsPage() {
  const categories = CATEGORIES.filter((category) => INTEGRATIONS.some((app) => app.category === category));
  return (
    <ContentPage
      heading="Works with the apps you already use."
      lede={`Connect an app once, then choose which gofers may use it and what they may do there. ${APP_COUNT} apps are ready to connect, and you can add your own.`}
    >
      <nav aria-label="App categories">
        <ul className="flex flex-wrap gap-2">
          {categories.map((category) => (
            <li key={category}>
              <a href={`#${categoryId(category)}`} className={chip}>
                {category}
              </a>
            </li>
          ))}
          <li>
            <a href="#every-app" className={chip}>
              Every app
            </a>
          </li>
          <li>
            <a href="#your-own" className={chip}>
              Your own
            </a>
          </li>
        </ul>
      </nav>

      {categories.map((category) => (
        <section key={category} aria-labelledby={categoryId(category)} className="mt-16">
          <h2 id={categoryId(category)} className="display border-b border-ink/10 pb-4 text-[clamp(1.6rem,3.2vw,2.3rem)] leading-[1.05] text-ink">
            {category}
          </h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {INTEGRATIONS.filter((app) => app.category === category).map((app) => (
              <li key={app.id}>
                <AppTile app={app} />
              </li>
            ))}
          </ul>
        </section>
      ))}

      <Section id="every-app" title={`Every app, all ${APP_COUNT}.`} lede="Search for yours. Apps with a page have set-up notes and ready-made gofers that use them.">
        <AllApps id="app-list" />
      </Section>

      <Section id="your-own" title="Or bring your own." lede="If an app isn't listed, connect it yourself. Each operation it offers becomes a tool your gofer can use.">
        <div className="grid gap-4 lg:grid-cols-3">
          <ToneCard tone="peach" bot={BOTS.reviewer} title="Any MCP server">
            Paste a remote MCP server&rsquo;s address, or search the public MCP registry and pick one. You can also ask your gofer
            to add a server by its address.
          </ToneCard>
          <ToneCard tone="sky" bot={BOTS.researcher} title="Any API with an OpenAPI document">
            Give it an OpenAPI 3 document in JSON or YAML and sign in with a token or header. Reads run under your permissions,
            and other calls ask first.
          </ToneCard>
          <ToneCard tone="pink" bot={BOTS.social} title="Any GraphQL API">
            Each query and mutation becomes a tool. Queries run under your permissions, and mutations ask before they change
            anything.
          </ToneCard>
        </div>
      </Section>

      <Section id="connecting" title="How connecting works.">
        <ConnectSteps />
      </Section>

      <CallToAction title="Connect your first app." body="Start your gofer, connect the apps you use, and hand it the busywork." />
    </ContentPage>
  );
}
