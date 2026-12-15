import { GoferMark } from "@/components/brand/bots";

export function Wordmark({ mark, className }: { mark: number; className: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <GoferMark size={mark} />
      <span className={`display flex items-baseline leading-none ${className}`}>
        <span className="hand mr-[0.14em] inline-block -rotate-6 text-[0.95em] font-semibold tracking-normal text-ink-soft">hey</span>
        gofer
      </span>
    </span>
  );
}
