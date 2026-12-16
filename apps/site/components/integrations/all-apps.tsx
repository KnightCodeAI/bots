import { AppFilter } from "@/components/integrations/app-filter";
import { ALL_APPS, APP_GROUPS, type ListedApp } from "@/content/apps";

const name = (app: ListedApp) => {
  const lower = app.name.toLowerCase();
  return lower.replace(/[^a-z0-9]/g, "") === app.id ? lower : `${lower} ${app.id}`;
};

function Row({ app }: { app: ListedApp }) {
  const inner = (
    <>
      <span>
        <img src={app.icon} alt="" width={18} height={18} loading="lazy" decoding="async" />
      </span>
      <span>{app.name}</span>
    </>
  );
  return app.href ? <a href={app.href}>{inner}</a> : <span>{inner}</span>;
}

export function AllApps({ id }: { id: string }) {
  const groups = APP_GROUPS.filter((group) => ALL_APPS.some((app) => app.group === group));
  return (
    <div id={id}>
      <AppFilter list={id} groups={groups} />
      <ul className="app-list mt-8 grid gap-x-4 gap-y-0.5 sm:grid-cols-2 lg:grid-cols-4">
        {ALL_APPS.map((app) => (
          <li key={app.id} data-name={name(app)} data-group={app.group.toLowerCase()}>
            <Row app={app} />
          </li>
        ))}
      </ul>
      <p data-empty className="hidden py-12 text-center text-[15px] text-ink-mute">
        No app by that name yet. You can still add it as an MCP server or an API, below.
      </p>
    </div>
  );
}
