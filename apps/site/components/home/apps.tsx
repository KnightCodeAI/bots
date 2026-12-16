import { APP_COUNT, POPULAR_APPS } from "@/content/apps";

export function Apps() {
  return (
    <section aria-labelledby="apps" className="px-4 pb-28 sm:px-8">
      <div className="mx-auto grid max-w-6xl gap-10 rounded-[40px] bg-white px-6 py-12 shadow-[0_0_0_1px_rgb(27_27_24/0.06)] sm:px-12 sm:py-14 lg:grid-cols-[1fr_1.25fr] lg:items-center">
        <div className="max-w-md">
          <h2 id="apps" className="display text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.02] text-balance text-ink">
            Works with {APP_COUNT} apps.
          </h2>
          <p className="mt-4 text-[17px] leading-relaxed text-pretty text-ink-soft">
            Connect the apps you already use, and choose what each gofer may do there. Missing one? Add any MCP server or API.
          </p>
          <a
            href="/integrations#every-app"
            className="sticker-edge mt-8 inline-flex min-h-12 items-center rounded-full bg-ink px-6 text-[16px] font-semibold text-paper focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            See every app
          </a>
        </div>
        <ul className="grid grid-cols-4 gap-3 sm:grid-cols-6">
          {POPULAR_APPS.map((app) => (
            <li key={app.id}>
              <a
                href={app.href ?? "/integrations#every-app"}
                title={app.name}
                className="grid aspect-square place-items-center rounded-[22px] bg-paper transition-[translate] duration-200 hover:-translate-y-0.5 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
              >
                <img src={app.icon} alt="" width={40} height={40} loading="lazy" decoding="async" className="size-[42%] object-contain" />
                <span className="sr-only">{app.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
