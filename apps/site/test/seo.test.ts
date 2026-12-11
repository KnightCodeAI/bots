import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { SITE } from "@/lib/site";
import { fullTitle, pageMetadata } from "@/seo/metadata";
import { indexedPages, type PageSeo, PAGES } from "@/seo/pages";

const appDir = join(import.meta.dirname, "..", "app");
const pages = Object.values<PageSeo>(PAGES);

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
        pages.map((page) => page.path),
        `${path} has no entry in seo/pages.ts`,
      ).toContain(path);
      const layout = join(dirname(file), "layout.tsx");
      const source = readFileSync(file, "utf8") + (existsSync(layout) ? readFileSync(layout, "utf8") : "");
      expect(source, `${relative(appDir, file)} must export metadata from pageMetadata(PAGES...)`).toMatch(/pageMetadata\(PAGES\./);
    }
    expect(routes.map(routePath).sort()).toEqual(pages.map((page) => page.path).sort());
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
