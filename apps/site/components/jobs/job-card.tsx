import { Face } from "@/components/brand/bots";
import { ConnectorLogo } from "@/components/brand/connector-logo";
import { botOf, type Job, jobPath } from "@/content/jobs";

export function JobCard({ job }: { job: Job }) {
  return (
    <a
      href={jobPath(job)}
      className="group flex h-full items-start gap-4 rounded-[28px] bg-white p-5 shadow-[0_0_0_1px_rgb(27_27_24/0.06)] transition-[translate,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgb(27_27_24/0.08),0_20px_40px_-24px_rgb(27_27_24/0.45)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
    >
      <Face bot={botOf(job)} size={52} state="idle" className="shrink-0" />
      <span className="min-w-0">
        <span className="block text-[17px] font-semibold text-ink">{job.name}</span>
        <span className="mt-1 block text-[15px] leading-snug text-pretty text-ink-soft">{job.description}</span>
        {job.connectors.length > 0 && (
          <span className="mt-3 flex gap-1.5">
            {job.connectors.map((id) => (
              <span key={id} className="grid size-7 place-items-center rounded-full bg-paper">
                <ConnectorLogo id={id} className="size-3.5" />
              </span>
            ))}
          </span>
        )}
      </span>
    </a>
  );
}
