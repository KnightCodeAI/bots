import { Wordmark } from "@/components/brand/wordmark";
import { FooterMark } from "@/components/site/footer-mark";
import { COMPETITORS, vsPath } from "@/content/compare/registry";
import { APP_URL, LAUNCHED, SITE } from "@/lib/site";

const link =
  "inline-flex min-h-11 items-center rounded-lg text-[15px] text-ink-soft transition-colors hover:text-ink focus-visible:outline-[3px] focus-visible:outline-ink";

export function Footer() {
  const columns = [
    {
      title: "Product",
      links: [
        ["Jobs", "/jobs"],
        ["Integrations", "/integrations"],
        ["Voice", "/voice"],
        ["Pricing", "/pricing"],
        ["Security", "/security"],
        ["Download", "/download"],
        ["Try the demo", "/demo"],
      ],
    },
    {
      title: "Resources",
      links: [
        ["Docs", "/docs"],
        ["Self-host", "/self-host"],
        ["Blog", "/blog"],
        ["Changelog", "/changelog"],
        ["GitHub", SITE.github],
      ],
    },
    {
      title: "Compare",
      links: [...COMPETITORS.map((competitor) => [`vs ${competitor.name}`, vsPath(competitor.slug)] as const), ["All comparisons", "/compare"] as const],
    },
    {
      title: "Company",
      links: [
        ["About", "/about"],
        ["Contact", "/contact"],
        ...(LAUNCHED ? [["Sign in", APP_URL] as const] : []),
      ],
    },
    {
      title: "Legal",
      links: [
        ["Privacy", "/privacy"],
        ["Terms", "/terms"],
        ["Refunds", "/refunds"],
        ["Subprocessors", "/subprocessors"],
      ],
    },
  ];

  return (
    <footer className="overflow-hidden px-4 pt-8 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-ink/10 pt-10 sm:grid-cols-3 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto_auto] lg:gap-12">
          <div className="col-span-2 max-w-xs sm:col-span-3 lg:col-span-1">
            <a href="/" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-ink focus-visible:outline-[3px] focus-visible:outline-ink">
              <Wordmark className="text-2xl" />
            </a>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
              A helper with its own computer. Text it what you need, and get on with your day.
            </p>
          </div>
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="text-sm font-semibold text-ink">{column.title}</h2>
              <ul className="mt-2">
                {column.links.map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className={link}>
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <FooterMark />
      </div>
    </footer>
  );
}
