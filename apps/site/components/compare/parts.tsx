import type { ReactNode } from "react";

export const RETRIEVED = "2026-12-11";
export const RECHECKED = "2026-12-18";

export function Cite({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} rel="nofollow noopener" target="_blank" className="font-medium text-ink underline decoration-ink/30 decoration-1 underline-offset-[0.2em] hover:decoration-ink">
      {children}
    </a>
  );
}

export function Verdict({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="short-answer" className="max-w-3xl rounded-[28px] bg-[#fff1b8] p-7 sm:p-8">
      <h2 id="short-answer" className="hand text-[1.9rem] leading-none text-ink">
        The short answer
      </h2>
      <div className="mt-4 space-y-3 text-[17px] leading-relaxed text-ink/85">{children}</div>
    </section>
  );
}

export function Disclosure({ children }: { children: ReactNode }) {
  return <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-ink-mute">{children}</p>;
}

export type Row = { label: string; left: ReactNode; right: ReactNode; winner?: "left" | "right" | "tie" };

export function CompareTable({
  caption,
  leftName,
  rightName,
  rows,
  plain = false,
}: {
  caption: string;
  leftName: string;
  rightName: string;
  rows: Row[];
  plain?: boolean;
}) {
  const cell = (side: "left" | "right", row: Row) =>
    `px-4 py-3.5 align-top text-[15px] leading-snug ${row.winner === side ? "font-semibold text-ink" : "text-ink-soft"}`;
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[36rem] overflow-hidden rounded-[24px] bg-white text-left shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-ink/10 bg-paper-deep/60">
            <th scope="col" className="px-4 py-3.5 text-sm font-semibold text-ink-mute">
              <span className="sr-only">Feature</span>
            </th>
            <th scope="col" className="px-4 py-3.5 text-[15px] font-semibold text-ink">
              {leftName}
            </th>
            <th scope="col" className="px-4 py-3.5 text-[15px] font-semibold text-ink">
              {rightName}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink/8">
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="w-[26%] px-4 py-3.5 align-top text-[15px] font-semibold text-ink">
                {row.label}
              </th>
              <td className={cell("left", row)}>{row.left}</td>
              <td className={cell("right", row)}>{row.right}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {plain ? null : <p className="mt-3 text-[13px] text-ink-mute">Bold marks the stronger side for that row, where one is clearly stronger.</p>}
    </div>
  );
}

export function Category({
  id,
  title,
  winner,
  verdict,
  children,
}: {
  id: string;
  title: string;
  winner: string;
  verdict?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-16 max-w-3xl">
      <h2 id={id} className="display text-[clamp(1.6rem,3.2vw,2.3rem)] leading-[1.08] text-balance text-ink">
        {title}
      </h2>
      <p className="mt-3 inline-flex rounded-full bg-ink px-3 py-1 text-sm font-semibold text-paper">{winner}</p>
      <div className="prose mt-4">
        {children}
        {verdict ? (
          <p>
            <strong>{verdict}</strong>
          </p>
        ) : null}
      </div>
    </section>
  );
}

export const linkClass = "font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2";

export function SectionHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="display text-[clamp(1.6rem,3.2vw,2.3rem)] leading-[1.08] text-balance text-ink">
      {children}
    </h2>
  );
}
