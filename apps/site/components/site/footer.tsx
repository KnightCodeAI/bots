import { Wordmark } from "@/components/brand/wordmark";
import { FooterMark } from "@/components/site/footer-mark";
import { ASSISTANTS, assistantPath } from "@/content/assistants";
import { ALT_ENTRIES, altPath, COMPETITORS, vsPath } from "@/content/compare/registry";
import { APP_URL, LAUNCHED, SITE } from "@/lib/site";

const FOOTER_ALTERNATIVES = new Set<string>(["grok-bot", "openclaw", "hermes-agent", "muse"]);

const LISTINGS = [
  {
    href: "https://aiagentsdirectory.com/agent/heygofer",
    src: "https://aiagentsdirectory.com/featured-badge.svg?v=2024",
    alt: "HeyGofer - Featured on AI Agents Directory",
    width: 200,
    height: 50,
    className: "h-10 w-auto",
  },
  {
    href: "https://www.opensourcealternatives.to",
    src: "https://www.opensourcealternatives.to/badge-osa.svg",
    alt: "As seen on Open Source Alternatives",
    width: 378,
    height: 28,
    className: "h-7 w-auto max-w-full object-contain",
  },
];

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
      title: "What it can do",
      links: ASSISTANTS.slice(0, 7).map((assistant) => [assistant.label, assistantPath(assistant)] as const),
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
      links: [
        ...COMPETITORS.slice(0, 2).map((competitor) => [`vs ${competitor.name}`, vsPath(competitor.slug)] as const),
        ...ALT_ENTRIES.filter((entry) => FOOTER_ALTERNATIVES.has(entry.slug)).map((entry) => [`${entry.name} alternatives`, altPath(entry.slug)] as const),
        ["All comparisons", "/compare"] as const,
      ],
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
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-ink/10 pt-10 sm:grid-cols-3 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto_auto_auto] lg:gap-9">
          <div className="col-span-2 max-w-xs sm:col-span-3 lg:col-span-1">
            <a href="/" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-ink focus-visible:outline-[3px] focus-visible:outline-ink">
              <Wordmark className="text-2xl" />
            </a>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
              An AI assistant with its own computer. Text it what you need, and get on with your day.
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

        <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-3">
          <span className="text-sm text-ink-soft">Listed on</span>
          {LISTINGS.map((listing) => (
            <a
              key={listing.href}
              href={listing.href}
              target="_blank"
              rel="noopener"
              title={listing.alt}
              className="inline-flex min-h-11 items-center rounded-lg focus-visible:outline-[3px] focus-visible:outline-ink"
            >
              <img src={listing.src} alt={listing.alt} width={listing.width} height={listing.height} loading="lazy" decoding="async" className={listing.className} />
            </a>
          ))}
        </div>

        <FooterMark />
      </div>
    </footer>
  );
}
