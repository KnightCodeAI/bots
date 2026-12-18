import { ApprovalMock } from "@/components/content/security-visuals";

const RULES = [
  ["It asks first", "You choose what it may do alone. An approval covers one exact action, once."],
  ["It never sees your passwords", "Saved logins are filled in for it, only on the site they belong to."],
  ["Buying waits for you", "Its browser stops at the button that places the order until you confirm the purchase."],
] as const;

export function Control() {
  return (
    <section aria-labelledby="control" className="px-4 pb-28 sm:px-8">
      <div className="mx-auto grid max-w-6xl items-center gap-12 rounded-[40px] bg-[#d4e6ff] px-6 py-12 sm:px-12 lg:grid-cols-2 lg:py-16">
        <div>
          <h2 id="control" className="display text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.02] text-balance text-ink">
            You have the last word.
          </h2>
          <dl className="mt-8 max-w-md divide-y divide-ink/10 border-y border-ink/10">
            {RULES.map(([rule, detail]) => (
              <div key={rule} className="py-4">
                <dt className="text-[17px] font-semibold text-ink">{rule}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-pretty text-ink/70">{detail}</dd>
              </div>
            ))}
          </dl>
          <a
            href="/security"
            className="sticker-edge mt-8 inline-flex min-h-12 items-center rounded-full bg-ink px-6 text-[16px] font-semibold text-paper focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            How it keeps you safe
          </a>
        </div>
        <ApprovalMock />
      </div>
    </section>
  );
}
