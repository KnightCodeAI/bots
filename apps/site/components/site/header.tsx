"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { ConnectorLogo } from "@/components/brand/connector-logo";
import { Icon } from "@/components/brand/icons";
import { Wordmark } from "@/components/brand/wordmark";
import { APP_URL, LAUNCHED, SITE, START } from "@/lib/site";

const LINKS = [
  ["Jobs", "/jobs"],
  ["Integrations", "/integrations"],
  ["Pricing", "/pricing"],
  ["Security", "/security"],
  ["Docs", "/docs"],
] as const;

const MORE = [
  ["Self-host", "/self-host"],
  ["Blog", "/blog"],
  ["Changelog", "/changelog"],
  ["About", "/about"],
] as const;

const onScroll = (notify: () => void) => {
  window.addEventListener("scroll", notify, { passive: true });
  return () => window.removeEventListener("scroll", notify);
};

const closeMenu = () => document.getElementById("site-menu")?.hidePopover();

const focusRing = "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink";

export function Header() {
  const path = usePathname();
  const scrolled = useSyncExternalStore(onScroll, () => window.scrollY > 8, () => false);

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-[background-color,border-color] duration-300 ${
        scrolled ? "border-ink/8 bg-paper/85 backdrop-blur-md" : "border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-8 sm:py-4">
        <a href="/" aria-label="HeyGofer home" className={`flex min-h-11 items-center rounded-lg ${focusRing}`}>
          <Wordmark mark={34} className="text-[1.7rem]" />
        </a>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1 rounded-full bg-white/70 p-1 shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
            {LINKS.map(([label, href]) => {
              const current = path === href || (!href.includes("#") && path.startsWith(`${href}/`));
              return (
                <li key={href}>
                  <a
                    href={href}
                    aria-current={current ? "page" : undefined}
                    className={`inline-flex min-h-9 items-center rounded-full px-4 text-[15px] font-medium transition-colors ${focusRing} ${
                      current ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper-deep hover:text-ink"
                    }`}
                  >
                    {label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-1 sm:gap-3">
          <a
            href={SITE.github}
            aria-label="HeyGofer on GitHub, open source"
            className={`hidden min-h-11 items-center gap-2 rounded-full px-3 text-[15px] font-medium whitespace-nowrap text-ink-soft hover:text-ink md:inline-flex ${focusRing}`}
          >
            <ConnectorLogo id="github" className="size-5" />
            Open source
          </a>
          {LAUNCHED && (
            <a
              href={APP_URL}
              className={`hidden min-h-11 items-center rounded-full px-3 text-[15px] font-medium whitespace-nowrap text-ink-soft hover:text-ink sm:inline-flex ${focusRing}`}
            >
              Sign in
            </a>
          )}
          <a
            href={APP_URL}
            className={`sticker-edge relative rounded-full bg-marker px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-ink transition-[rotate] duration-200 after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 hover:-rotate-2 sm:px-4 sm:py-2 sm:text-[15px] ${focusRing}`}
          >
            {START}
          </a>
          <button
            type="button"
            popoverTarget="site-menu"
            aria-label="Menu"
            className={`grid size-11 place-items-center rounded-full text-ink hover:bg-paper-deep lg:hidden ${focusRing}`}
          >
            <Icon name="menu" className="size-6" />
          </button>
        </div>
      </div>

      <div
        id="site-menu"
        popover="auto"
        className="menu-sheet w-[min(20rem,calc(100vw-2rem))] rounded-[28px] bg-white p-3 text-ink shadow-[0_0_0_1px_rgb(27_27_24/0.06),0_32px_64px_-24px_rgb(27_27_24/0.4)]"
      >
        <div className="flex items-center justify-between px-3 py-1">
          <span className="text-sm font-semibold text-ink-mute">Menu</span>
          <button
            type="button"
            popoverTarget="site-menu"
            popoverTargetAction="hide"
            aria-label="Close menu"
            className={`grid size-11 place-items-center rounded-full hover:bg-paper-deep ${focusRing}`}
          >
            <Icon name="close" className="size-5" />
          </button>
        </div>
        <nav aria-label="Menu">
          <ul className="grid">
            {[...LINKS, ...MORE].map(([label, href]) => (
              <li key={href}>
                <a
                  href={href}
                  onClick={closeMenu}
                  aria-current={path === href ? "page" : undefined}
                  className={`flex min-h-12 items-center rounded-2xl px-3 text-[17px] font-medium hover:bg-paper-deep aria-[current=page]:bg-paper-deep ${focusRing}`}
                >
                  {label}
                </a>
              </li>
            ))}
            <li>
              <a href={SITE.github} onClick={closeMenu} className={`flex min-h-12 items-center gap-2.5 rounded-2xl px-3 text-[17px] font-medium hover:bg-paper-deep ${focusRing}`}>
                <ConnectorLogo id="github" className="size-5" />
                Open source on GitHub
              </a>
            </li>
            {LAUNCHED && (
              <li className="mt-2 border-t border-ink/8 pt-2">
                <a href={APP_URL} className={`flex min-h-12 items-center rounded-2xl px-3 text-[17px] font-medium hover:bg-paper-deep ${focusRing}`}>
                  Sign in
                </a>
              </li>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}
