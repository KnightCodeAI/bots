import { GoferMark } from "../bots";
import { Capabilities } from "../capabilities";
import { Closing } from "../closing";
import { Faq } from "../faq";
import { Footer } from "../footer";
import { Hero } from "../hero";
import { Jobs } from "../jobs";
import { Pricing } from "../pricing";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.heygofer.app";

export default function Home() {
  return (
    <div className="relative z-10">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <a href="/" className="flex min-h-11 items-center gap-1.5 rounded-lg focus-visible:outline-[3px] focus-visible:outline-ink">
          <GoferMark size={34} />
          <span className="display text-[1.7rem] leading-none">gofer</span>
        </a>
        <nav aria-label="Account" className="flex items-center gap-1 sm:gap-3">
          <a
            href={APP_URL}
            className="relative rounded-full px-2 py-2 text-sm whitespace-nowrap font-medium after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 sm:px-3 sm:text-[15px] text-ink-soft hover:text-ink focus-visible:outline-[3px] focus-visible:outline-ink"
          >
            Sign in
          </a>
          <a
            href={APP_URL}
            className="sticker-edge relative rounded-full bg-marker px-3 py-1.5 after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 text-sm whitespace-nowrap font-semibold sm:px-4 sm:py-2 sm:text-[15px] text-ink transition-[rotate] duration-200 hover:-rotate-2 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Get your gofer
          </a>
        </nav>
      </header>
      <main>
        <Hero appUrl={APP_URL} />
        <Capabilities />
        <Jobs />
        <Pricing appUrl={APP_URL} />
        <Faq />
      </main>
      <Closing appUrl={APP_URL} />
      <Footer appUrl={APP_URL} />
    </div>
  );
}
