import { Face } from "@/components/brand/bots";
import { BOTS } from "@/components/brand/crew";
import { FaqList } from "@/components/content/blocks";
import { FAQ } from "@/content/faq";

export function Faq() {
  return (
    <section aria-labelledby="faq" className="px-4 pb-28 sm:px-8">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <Face bot={BOTS.gofer} size={72} state="happy" />
          <h2 id="faq" className="display mt-6 text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.02] text-ink">
            Questions, answered.
          </h2>
          <p className="mt-4 max-w-sm text-[17px] leading-relaxed text-ink-soft">
            The short version of what it does, what it asks first and what it never sees.
          </p>
        </div>
        <FaqList items={FAQ} />
      </div>
    </section>
  );
}
