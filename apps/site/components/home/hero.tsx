import { Fragment } from "react";
import { AppLogo } from "@/components/brand/chat-app-logos";
import { Icon } from "@/components/brand/icons";
import { APPS } from "@/components/home/chat-apps";
import { HeroHeadline } from "@/components/home/hero-headline";
import { ProductDemo } from "@/components/home/product-demo";
import { APP_URL, START } from "@/lib/site";

export function Hero() {
  return (
    <section className="relative px-4 pb-24 text-center sm:px-8">
      <div aria-hidden="true" className="halftone pointer-events-none absolute inset-x-0 -top-24 h-[56rem]" />

      <div className="relative mx-auto max-w-7xl pt-2 sm:pt-4 xl:pt-16 xl:pb-8">
        <HeroHeadline />

        <p className="relative mx-auto mt-6 max-w-[37rem] text-lg leading-[1.65] text-pretty text-ink-soft">
          <strong className="font-semibold text-ink">HeyGofer</strong> is an open source AI personal assistant with its own computer in the
          cloud. Text it from{" "}
          {APPS.map((a, i) => (
            <Fragment key={a.label}>
              {i === 0 ? "" : i === APPS.length - 1 ? " or " : ", "}
              <span className="inline-flex items-baseline gap-1 font-semibold whitespace-nowrap text-ink">
                <AppLogo name={a.logo} className="size-[0.95em] shrink-0 translate-y-[0.14em]" />
                {a.label}
              </span>
            </Fragment>
          ))}
          , and it signs in to your sites, gets the errand done and asks before it pays for anything.
        </p>

        <div className="relative mt-8 flex flex-col items-center gap-3">
          <a
            href={APP_URL}
            className="sticker-edge inline-flex items-center rounded-full bg-ink px-7 py-3.5 text-lg font-semibold text-paper transition-[rotate,scale] duration-200 hover:-rotate-2 hover:scale-[1.03] focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-ink active:scale-95"
          >
            {START}
          </a>
          <p className="inline-flex items-center gap-1.5 text-sm text-ink-soft">
            <Icon name="moon" className="size-4 text-grape" />
            Keeps going with your laptop shut.
          </p>
          <p className="text-[15px] text-ink-soft">
            Or{" "}
            <a
              href="/self-host"
              className="relative font-medium text-ink underline decoration-1 underline-offset-[0.2em] after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 hover:decoration-2 focus-visible:outline-[3px] focus-visible:outline-ink"
            >
              run it on your own server, free
            </a>
          </p>
        </div>
      </div>

      <ProductDemo />
    </section>
  );
}
