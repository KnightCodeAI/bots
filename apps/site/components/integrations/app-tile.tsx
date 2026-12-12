import { ConnectorLogo } from "@/components/brand/connector-logo";
import { type Integration, integrationPath, jobsUsing } from "@/content/integrations";

export function AppTile({ app }: { app: Integration }) {
  const used = jobsUsing(app).length;
  return (
    <a
      href={integrationPath(app)}
      className="group flex h-full items-start gap-4 rounded-[28px] bg-white p-5 shadow-[0_0_0_1px_rgb(27_27_24/0.06)] transition-[translate,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgb(27_27_24/0.08),0_20px_40px_-24px_rgb(27_27_24/0.45)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-[18px] bg-paper transition-[rotate] duration-300 group-hover:-rotate-6 motion-reduce:transition-none">
        <ConnectorLogo id={app.id} className="size-7" />
      </span>
      <span className="min-w-0">
        <span className="block text-[17px] font-semibold text-ink">{app.name}</span>
        <span className="mt-1 block text-[15px] leading-snug text-ink-soft">{app.about}</span>
        {used > 0 && <span className="mt-2 block text-[13px] font-medium text-ink-mute">Used by {used === 1 ? "1 ready-made gofer" : `${used} ready-made gofers`}</span>}
      </span>
    </a>
  );
}
