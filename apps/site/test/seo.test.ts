import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { SITE } from "@/lib/site";
import { fullTitle, pageMetadata } from "@/seo/metadata";
import { ALT_CONTENT, COMPARISONS } from "@/content/compare/content";
import { LISTINGS } from "@/content/compare/listings";
import { ALT_ENTRIES, altParams, compareParams, COMPETITORS } from "@/content/compare/registry";
import { POSTS, postParams } from "@/content/blog";
import { DOCS, docParams, docSource } from "@/content/docs";
import { INTEGRATIONS, integrationParams } from "@/content/integrations";
import { AREAS, JOBS, jobParams } from "@/content/jobs";
import { TEAMS, teamParams } from "@/content/teams";
import { ASSISTANTS, assistantParams } from "@/content/assistants";
import { JOB_SEARCH } from "@/content/job-search";
import { KEYWORDS } from "@/seo/keywords";
import { allPages, indexedPages, type PageSeo, PAGES } from "@/seo/pages";

const appDir = join(import.meta.dirname, "..", "app");
const pages = allPages();
const staticPages = Object.values<PageSeo>(PAGES);

const routeFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? routeFiles(join(dir, entry.name)) : entry.name === "page.tsx" ? [join(dir, entry.name)] : [],
  );

const routePath = (file: string) => {
  const segments = relative(appDir, dirname(file))
    .split(/[\\/]/)
    .filter((segment) => segment && !segment.startsWith("("));
  return `/${segments.join("/")}`;
};

const duplicates = (values: string[]) => values.filter((value, index) => values.indexOf(value) !== index);

describe("page metadata", () => {
  test("every title and description is unique", () => {
    expect(duplicates(pages.map(fullTitle))).toEqual([]);
    expect(duplicates(pages.map((page) => page.description))).toEqual([]);
    expect(duplicates(pages.map((page) => page.path))).toEqual([]);
  });

  test.each(pages.map((page) => [page.path, page] as const))("%s has a title and description search engines show in full", (_, page) => {
    expect(fullTitle(page).length, fullTitle(page)).toBeLessThanOrEqual(60);
    expect(page.description.length, page.description).toBeGreaterThanOrEqual(70);
    expect(page.description.length, page.description).toBeLessThanOrEqual(160);
  });

  test("every route is in the registry and sets its metadata from it", () => {
    const routes = routeFiles(appDir).filter((file) => !file.includes("["));
    for (const file of routes) {
      const path = routePath(file);
      expect(
        staticPages.map((page) => page.path),
        `${path} has no entry in seo/pages.ts`,
      ).toContain(path);
      const layout = join(dirname(file), "layout.tsx");
      const source = readFileSync(file, "utf8") + (existsSync(layout) ? readFileSync(layout, "utf8") : "");
      expect(source, `${relative(appDir, file)} must export metadata from pageMetadata(PAGES...)`).toMatch(/pageMetadata\(PAGES\./);
    }
    expect(routes.map(routePath).sort()).toEqual(staticPages.map((page) => page.path).sort());
  });

  test("every ready-made gofer has its own page, and its route builds exactly those pages", () => {
    const source = readFileSync(join(appDir, "(marketing)", "jobs", "[id]", "page.tsx"), "utf8");
    expect(source).toMatch(/export const generateStaticParams = jobParams;/);
    expect(jobParams().map((params) => params.id)).toEqual(JOBS.map((job) => job.id));
    expect(new Set(JOBS.map((job) => job.id)).size).toBe(JOBS.length);
    expect(pages.filter((page) => page.path.startsWith("/jobs/"))).toHaveLength(JOBS.length);
  });

  test("every ready-made gofer has search copy, and none is left over from a removed one", () => {
    expect(Object.keys(JOB_SEARCH).sort()).toEqual(JOBS.map((job) => job.id).sort());
  });

  test("every assistant page is built by its route and starts from gofers that exist", () => {
    const source = readFileSync(join(appDir, "(marketing)", "ai-assistant", "[id]", "page.tsx"), "utf8");
    expect(source).toMatch(/export const generateStaticParams = assistantParams;/);
    expect(assistantParams().map((params) => params.id)).toEqual(ASSISTANTS.map((assistant) => assistant.id));
    expect(pages.filter((page) => page.path.startsWith("/ai-assistant/"))).toHaveLength(ASSISTANTS.length);
    expect(ASSISTANTS.flatMap((assistant) => assistant.jobs).filter((id) => !JOBS.some((job) => job.id === id))).toEqual([]);
  });

  test("every integration has its own page, and its route builds exactly those pages", () => {
    const source = readFileSync(join(appDir, "(marketing)", "integrations", "[id]", "page.tsx"), "utf8");
    expect(source).toMatch(/export const generateStaticParams = integrationParams;/);
    expect(integrationParams().map((params) => params.id)).toEqual(INTEGRATIONS.map((app) => app.id));
    expect(new Set(INTEGRATIONS.map((app) => app.id)).size).toBe(INTEGRATIONS.length);
    expect(pages.filter((page) => page.path.startsWith("/integrations/"))).toHaveLength(INTEGRATIONS.length);
  });

  test("every competitor has a comparison page, every product an alternatives page, and the routes build exactly those", () => {
    const source = (route: string) => readFileSync(join(appDir, "(marketing)", route, "[slug]", "page.tsx"), "utf8");
    const slugs = ALT_ENTRIES.map((entry) => entry.slug);
    expect(source("vs")).toMatch(/export const generateStaticParams = compareParams;/);
    expect(source("alternatives")).toMatch(/export const generateStaticParams = altParams;/);
    expect(pages.filter((page) => page.path.startsWith("/vs/"))).toHaveLength(COMPETITORS.length);
    expect(pages.filter((page) => page.path.startsWith("/alternatives/"))).toHaveLength(ALT_ENTRIES.length);
    expect(compareParams().map((params) => params.slug)).toEqual(COMPETITORS.map((competitor) => competitor.slug));
    expect(altParams().map((params) => params.slug)).toEqual(slugs);
    expect(Object.keys(COMPARISONS).sort()).toEqual(COMPETITORS.map((competitor) => competitor.slug).sort());
    for (const listed of [LISTINGS, ALT_CONTENT]) expect(Object.keys(listed).sort()).toEqual([...slugs].sort());
  });

  test.each(ALT_ENTRIES.map((entry) => [entry.slug, entry] as const))("the %s alternatives page lists as many products as its title says", (slug, entry) => {
    expect(entry.picks).not.toContain(slug);
    expect(new Set(entry.picks).size).toBe(entry.picks.length);
    const counts = `${entry.alt.title} ${entry.alt.description} ${entry.alt.share} ${ALT_CONTENT[slug].heading} ${ALT_CONTENT[slug].lede}`;
    const words: Record<string, number> = { six: 6, seven: 7, eight: 8 };
    const named = [...counts.matchAll(/\b(six|seven|eight|\d)\b(?= (?:\w+ ){0,4}(?:alternatives|options|compared|personal)|:? compared)/gi)].map((match) => words[match[1].toLowerCase()] ?? Number(match[1]));
    expect(named.length).toBeGreaterThan(0);
    expect(new Set(named)).toEqual(new Set([entry.picks.length + 1]));
  });

  test("each search phrase belongs to one page, and that page's title or description uses the words of its main phrase", () => {
    const stem = (text: string) => text.toLowerCase().replace(/[^a-z0-9/]+/g, " ").split(" ").filter(Boolean).map((word) => word.replace(/s$/, ""));
    expect(duplicates(Object.values(KEYWORDS).flat())).toEqual([]);
    const problems = Object.entries(KEYWORDS).flatMap(([path, [main]]) => {
      const page = indexedPages().find((entry) => entry.path === path);
      if (!page) return [`${path} in seo/keywords.ts is not an indexed page`];
      const used = stem(`${page.title} ${page.description}`);
      const missing = stem(main).filter((word) => !used.includes(word));
      return missing.length > 0 ? [`${path} never uses ${missing.join(", ")} from "${main}"`] : [];
    });
    expect(problems).toEqual([]);
  });

  test("every help page has a docs page titled by its heading, and the docs route builds exactly those", () => {
    const helpDir = join(import.meta.dirname, "..", "..", "..", "docs", "help");
    const help = readdirSync(helpDir).map((file) => `docs/help/${file}`);
    expect(DOCS.map((doc) => doc.source).filter((source) => source.startsWith("docs/help/")).sort()).toEqual(help.sort());
    for (const doc of DOCS) expect(docSource(doc).split("\n")[0], doc.source).toBe(`# ${doc.title}`);
    const source = readFileSync(join(appDir, "(marketing)", "docs", "[slug]", "page.tsx"), "utf8");
    expect(source).toMatch(/export const generateStaticParams = docParams;/);
    expect(docParams().map((params) => params.slug)).toEqual(DOCS.map((doc) => doc.slug));
    expect(pages.filter((page) => page.path.startsWith("/docs/"))).toHaveLength(DOCS.length);
  });

  test("every blog post has its own page, and the blog route builds exactly those", () => {
    const source = readFileSync(join(appDir, "(marketing)", "blog", "[slug]", "page.tsx"), "utf8");
    expect(source).toMatch(/export const generateStaticParams = postParams;/);
    expect(postParams().map((params) => params.slug)).toEqual(POSTS.map((post) => post.slug));
    expect(pages.filter((page) => page.path.startsWith("/blog/"))).toHaveLength(POSTS.length);
  });

  test("every kind of work has a team page, and the teams route builds exactly those", () => {
    const source = readFileSync(join(appDir, "(marketing)", "teams", "[id]", "page.tsx"), "utf8");
    expect(source).toMatch(/export const generateStaticParams = teamParams;/);
    expect(TEAMS.map((team) => team.area).sort()).toEqual([...AREAS].sort());
    expect(teamParams().map((params) => params.id)).toEqual(TEAMS.map((team) => team.id));
    expect(pages.filter((page) => page.path.startsWith("/teams/"))).toHaveLength(TEAMS.length);
  });

  test("every app a ready-made gofer uses has an integration page", () => {
    const used = new Set(JOBS.flatMap((job) => job.connectors));
    expect([...used].filter((id) => !INTEGRATIONS.some((app) => app.id === id))).toEqual([]);
  });

  test("every page with a URL parameter allows a blocking navigation, since its whole body and share image come from that parameter", () => {
    for (const file of routeFiles(appDir).filter((file) => file.includes("["))) {
      expect(readFileSync(file, "utf8"), `${relative(appDir, file)} must export const instant = false`).toMatch(/^export const instant = false;$/m);
    }
  });

  test("every indexed page has its own share image", () => {
    for (const file of routeFiles(appDir)) {
      const path = routePath(file);
      if (path === "/" || pages.find((page) => page.path === path)?.indexed === false) continue;
      expect(existsSync(join(dirname(file), "opengraph-image.tsx")), `${path} needs an opengraph-image.tsx`).toBe(true);
    }
  });

  test("pages left out of search are marked noindex", () => {
    for (const page of pages) {
      const robotsMeta = pageMetadata(page).robots;
      expect(robotsMeta === undefined, page.path).toBe(page.indexed !== false);
    }
  });
});

describe("crawler files", () => {
  test("the sitemap lists exactly the indexed pages, on the site's own domain", () => {
    expect(sitemap().map((entry) => entry.url)).toEqual(indexedPages().map((page) => `${SITE.url}${page.path === "/" ? "" : page.path}`));
  });

  test("robots.txt points at the sitemap", () => {
    expect(robots().sitemap).toBe(`${SITE.url}/sitemap.xml`);
  });
});
