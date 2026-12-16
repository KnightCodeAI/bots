export function EyedO({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <circle cx="50" cy="50" r="50" fill="#00ba69" />
      <rect x="27" y="22" width="13" height="27" rx="6.5" fill="#fafaf7" transform="rotate(-10 33.5 35.5)" />
      <rect x="50" y="22" width="13" height="27" rx="6.5" fill="#fafaf7" transform="rotate(-10 56.5 35.5)" />
    </svg>
  );
}

export function Wordmark({ className }: { className: string }) {
  return (
    <span className={`display flex items-baseline leading-none ${className}`}>
      <span className="sr-only">HeyGofer</span>
      <span aria-hidden="true" className="hand mr-[0.12em] inline-block -translate-y-[0.08em] -rotate-8 text-[0.92em] font-semibold tracking-normal text-ink-soft">hey</span>
      <span aria-hidden="true">g</span>
      <EyedO className="mx-[0.015em] inline-block size-[0.58em] shrink-0" />
      <span aria-hidden="true">fer</span>
    </span>
  );
}
