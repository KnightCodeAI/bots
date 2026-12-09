import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { REFERENCE_DIR } from "../../vite.config.ts";
import { MASK_COLOR, type MaskBox, paintMasksInPage } from "./masks.ts";

type Theme = "dark" | "light";

interface MeasuredElement {
	ref: string;
	box: { x: number; y: number; width: number; height: number };
	styles: Record<string, string>;
}

interface Measurement {
	screen: string;
	match: "full" | "chrome";
	viewport: { width: number; height: number };
	elements: MeasuredElement[];
	mask: MaskBox[];
}

interface ScreenRoute {
	path: string;
	steps?: (page: Page) => Promise<void>;
	mask?: string[];
	seed?: string;
	scope?: string;
	referenceMask?: boolean;
	textSized?: string[];
	interact?: (page: Page, measurement?: Measurement) => Promise<void>;
	refs?: Record<string, string>;
	ignore?: string[];
	pixels?: boolean;
}

async function openReactions(page: Page): Promise<void> {
	await page.locator('[data-ref="message"]').nth(2).hover();
	await page.locator('.kb-entry:hover [data-ref="message-actions"] button[aria-label="Add reaction"]').click();
	await page.locator(".kb-reaction-picker").waitFor();
}

function pickerRefs(): Record<string, string> {
	const shapes = ["blob", "cloud", "square", "sparkle", "clover", "heart", "flower", "teardrop", "tablet", "wedge", "house", "star", "hex"];
	const colors = ["black", "brown", "red", "orange", "yellow", "green", "cyan", "blue", "violet", "magenta", "gray"];
	const refs: Record<string, string> = { "avatar-preview": ".kb-create__avatar" };
	for (const shape of shapes) refs[`shape-${shape}`] = `button[aria-label="${shape} character shape"]`;
	for (const color of colors) {
		const button = `button[aria-label="${color[0]!.toUpperCase()}${color.slice(1)} character color"]`;
		refs[`color-${color}-button`] = button;
		refs[`color-${color}`] = `${button} > *`;
	}
	return refs;
}

const typeInComposer = (text: string) => async (page: Page) => {
	await page.getByRole("textbox", { name: "Message" }).click();
	await page.keyboard.type(text);
};

const AVATARS = "[data-avatar-box]";
const HIDE_TEXT = fileURLToPath(new URL("./hide-text.css", import.meta.url));
const TRANSCRIPT = '[data-ref="transcript"]';
const PANE = '[data-ref="info-pane"]';
const TABPANEL = '[data-ref="info-tabpanel"]';
const SETTINGS_BODY = '[data-ref="settings-body"]';
const SETTINGS_LAYER = ".kb-layer:popover-open";
const CONNECT_CARD = '[data-card="connect-app"]';

export const SCREENS: Record<string, ScreenRoute> = {
	shell: { path: "/bots/finley" },
	chat: { path: "/bots/finley?pane=closed" },
	"chat-streaming": { path: "/bots/finley?pane=closed", steps: typeInComposer("Review PR 12"), mask: [TRANSCRIPT] },
	"composer-mention": { path: "/bots/finley", steps: typeInComposer("@"), mask: [TRANSCRIPT, PANE] },
	"card-question": { path: "/bots/finley?pane=closed" },
	"card-approval": { path: "/bots/finley?pane=closed", mask: [TRANSCRIPT], scope: CONNECT_CARD },
	"card-takeover": { path: "/bots/finley?pane=closed", mask: [TRANSCRIPT], scope: CONNECT_CARD },
	"bot-create": { path: "/new", referenceMask: true },
	templates: { path: "/new?tab=templates", referenceMask: true },
	"bot-settings": { path: "/bots/finley?pane=details", textSized: ["settings-control"] },
	memory: { path: "/bots/finley/memory", referenceMask: true },
	computer: {
		path: "/bots/finley/computer",
		referenceMask: true,
		ignore: ["info-tabpanel"],
	},
	"computer-full": {
		path: "/bots/finley/computer?full=1",
		referenceMask: true,
		steps: async (page) => {
			await page.locator(".kb-computer-full__control").waitFor();
		},
		refs: {
			"computer-full": ".kb-computer-full",
			"stage-frame": ".kb-computer-full__stage .kb-screen",
			"control-bar": ".kb-computer-full__control",
		},
		ignore: ["control-bar"],
	},
	catalog: {
		path: "/connectors",
		referenceMask: true,
		textSized: ["chip", "section-title", "app-connect", "search", "view-all"],
	},
	connector: { path: "/connectors/gmail", referenceMask: true, textSized: ["app-connect"] },
	skills: { path: "/skills", referenceMask: true, textSized: ["search"] },
	routines: { path: "/bots/finley/routines" },
	"routine-edit": { path: "/bots/finley/routines/new", referenceMask: true },
	activity: { path: "/activity", referenceMask: true },
	usage: { path: "/settings/usage", referenceMask: true },
	pages: { path: "/bots/finley/library" },
	page: { path: "/pages/weekly", referenceMask: true },
	inbox: { path: "/inbox", referenceMask: true },
	"catch-up": { path: "/?away=5h", referenceMask: true },
	group: {
		path: "/groups/newfinley?pane=closed",
		seed: "newfinley",
		referenceMask: true,
		refs: { author: ".kb-author", "author-avatar": ".kb-author__avatar" },
	},
	"settings-account": { path: "/settings/account", referenceMask: true, scope: SETTINGS_LAYER, textSized: ["settings-control", "kit-button", "settings-copy"] },
	"settings-approvals": { path: "/settings/approvals", referenceMask: true, scope: SETTINGS_LAYER, textSized: ["add-rule"] },
	"settings-vault": { path: "/settings/vault", referenceMask: true, scope: SETTINGS_LAYER, textSized: ["type-tabs", "type-tab", "type-tab-active"] },
	"settings-payments": { path: "/settings/payments", referenceMask: true, scope: SETTINGS_LAYER },
	"settings-channels": { path: "/settings/channels", referenceMask: true, scope: SETTINGS_LAYER },
	"settings-billing": { path: "/settings/billing", referenceMask: true, scope: SETTINGS_LAYER },
	onboarding: { path: "/bots/finley?pane=closed&onboarding=1", referenceMask: true },
	"x-account-menu": {
		path: "/bots/finley",
		interact: (page) => page.getByRole("button", { name: "Open account menu" }).click(),
		refs: {
			menu: '[role="menu"]',
			"menu-item": '[role="menuitem"] >> nth=1',
			"menu-separator": '[data-ref="resize-handle"]',
		},
	},
	"x-menu-item-hover": {
		path: "/bots/finley",
		interact: async (page) => {
			await page.getByRole("button", { name: "Open account menu" }).click();
			await page.getByRole("menuitem").nth(1).hover();
		},
		refs: { "menu-item-hover": '[role="menuitem"] >> nth=1' },
	},
	"x-search": {
		path: "/bots/finley",
		interact: (page) => page.getByRole("button", { name: "Search" }).click(),
		ignore: ["search-dialog", "search-input"],
	},
	"x-composer-menu": {
		path: "/bots/finley",
		interact: (page) => page.getByRole("button", { name: "Composer actions" }).click(),
		refs: { menu: '[role="menu"]', "menu-item": '[role="menuitem"] >> nth=0' },
	},
	"x-message-hover": {
		path: "/bots/finley?pane=closed",
		interact: (page) => page.locator('[data-ref="message"]').nth(2).hover(),
		refs: {
			"message-hover": '[data-ref="message"] >> nth=2',
			"message-actions": '.kb-entry:hover [data-ref="message-actions"]',
			"message-action": '.kb-entry:hover [data-ref="message-actions"] button >> nth=1',
		},
	},
	"x-row-hover": {
		path: "/bots/finley",
		interact: (page) => page.locator('[data-ref="sidebar-row"]').first().hover(),
		refs: { "sidebar-row-hover": '[data-ref="sidebar-row"]' },
	},
	"x-button-hover": {
		path: "/bots/finley",
		interact: (page) => page.getByRole("button", { name: "Connect apps" }).hover(),
		refs: { "connect-apps-hover": '[data-ref="connect-apps"]' },
	},
	"x-icon-button-hover": {
		path: "/bots/finley",
		interact: async (page) => {
			await page.getByRole("button", { name: "New bot" }).hover();
			await page.waitForTimeout(700);
		},
		refs: { "icon-button-hover": '[data-ref="sidebar-new"]', tooltip: '[data-ref="tooltip"]:visible' },
	},
	"x-reaction-picker": {
		path: "/bots/finley?pane=closed",
		interact: (page) => openReactions(page),
		refs: {
			"reaction-picker": ".kb-reaction-picker",
			"reaction-cell": ".kb-reaction-picker .kb-emoji-cell >> nth=0",
			"reaction-more": ".kb-reaction-picker__more",
		},
		pixels: false,
	},
	"x-emoji-picker": {
		path: "/bots/finley?pane=closed",
		interact: async (page) => {
			await openReactions(page);
			await page.getByRole("button", { name: "More emoji" }).click();
			await page.locator(".kb-emoji-picker__grid .kb-emoji-cell").first().waitFor();
		},
		refs: {
			"emoji-search": ".kb-emoji-picker__search",
			"emoji-grid": ".kb-emoji-picker__grid",
			"emoji-cell": ".kb-emoji-picker__grid .kb-emoji-cell >> nth=0",
			"emoji-label": ".kb-emoji-picker__label >> nth=0",
			"emoji-footer": ".kb-emoji-picker__foot",
		},
		ignore: ["emoji-grid", "emoji-label"],
		pixels: false,
	},
	"x-reply-strip": {
		path: "/bots/finley?pane=closed",
		interact: async (page) => {
			await page.locator('[data-ref="message"]').nth(2).hover();
			await page.locator('.kb-entry:hover [data-ref="message-actions"] button[aria-label^="Reply to"]').click();
		},
		refs: {
			"reply-pill": ".kb-reply-pill",
			"reply-quote": ".kb-reply-pill__quote",
			"reply-label": ".kb-reply-pill__label",
			"reply-cancel": ".kb-reply-pill__cancel",
			composer: ".kb-composer",
		},
		textSized: ["reply-label"],
		pixels: false,
	},
	"x-avatar-picker": {
		path: "/bots/finley",
		interact: async (page, measurement) => {
			await page.getByRole("button", { name: "New bot" }).click();
			const chosen = measurement?.elements.find(
				(element) => /^color-[a-z]+$/.test(element.ref) && element.styles.boxShadow !== "none",
			);
			const color = chosen?.ref.slice("color-".length) ?? "red";
			await page.getByRole("radio", { name: `${color[0]!.toUpperCase()}${color.slice(1)} character color` }).click();
		},
		refs: pickerRefs(),
		pixels: false,
	},
};

const STYLE_KEYS = [
	"color",
	"background",
	"fontSize",
	"fontWeight",
	"lineHeight",
	"borderRadius",
	"boxShadow",
] as const;
const VIEWPORTS: [number, number][] = [
	[1440, 900],
	[1280, 800],
];

export async function compareToReference(page: Page, screen: string): Promise<void> {
	test.skip(!existsSync(resolve(REFERENCE_DIR, "measurements")), "no reference captures on this machine");
	const route = SCREENS[screen];
	if (!route) throw new Error(`no KnightCode route for reference screen "${screen}"`);
	for (const theme of ["dark", "light"] as const)
		for (const [width, height] of VIEWPORTS)
			await test.step(`${screen} ${theme} ${width}x${height}`, async () => {
				const name = `${screen}.${theme}.${width}x${height}`;
				const file = resolve(REFERENCE_DIR, "measurements", `${name}.json`);
				if (!existsSync(file)) return;
				const measurement = JSON.parse(readFileSync(file, "utf8")) as Measurement;
				await openScreen(page, screen, theme, width, height, measurement);
				const mismatches: string[] = [];
				for (const element of measurement.elements)
					if (!route.ignore?.includes(element.ref)) mismatches.push(...(await compareElement(page, element, route)));
				expect.soft(mismatches, `${name}: elements that differ from the reference`).toEqual([]);
				if (route.pixels === false) return;
				const css = readFileSync(HIDE_TEXT, "utf8");
				const targets = [AVATARS, ...(route.referenceMask ? [] : (route.mask ?? []))].map((selector) => ({ selector }));
				const boxes = route.referenceMask ? measurement.mask : [];
				await page.evaluate(paintMasksInPage, { targets, boxes, color: MASK_COLOR, css });
				await expect.soft(page).toHaveScreenshot(`${screen}-${theme}-${width}x${height}-masked.png`, {
					stylePath: HIDE_TEXT,
					maxDiffPixelRatio: 0.005,
				});
				await page.evaluate(paintMasksInPage, { targets: [], boxes: [], color: MASK_COLOR, css: null });
			});
}

export async function openScreen(
	page: Page,
	screen: string,
	theme: Theme,
	width: number,
	height: number,
	measurement?: Measurement,
): Promise<void> {
	const route = SCREENS[screen];
	if (!route) throw new Error(`no KnightCode route for reference screen "${screen}"`);
	await open(page, route, theme, width, height);
	if (route.interact) {
		await route.interact(page, measurement);
		await page.waitForTimeout(400);
	}
}

async function open(page: Page, route: ScreenRoute, theme: Theme, width: number, height: number): Promise<void> {
	await page.setViewportSize({ width, height });
	await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
	const separator = route.path.includes("?") ? "&" : "?";
	await page.goto(`${route.path}${separator}seed=${route.seed ?? "reference"}`);
	await page.evaluate(() => document.fonts.ready);
	await route.steps?.(page);
	await page.waitForFunction(() => {
		const transcript = document.querySelector('[data-ref="transcript"]');
		return !transcript || transcript.querySelector("[data-entry]") !== null;
	});
	// Boxes are measured only once text is in its final font: the UI's faces are loaded explicitly (a status check can
	// pass before a busy page has asked for them), then layout gets two frames.
	await page.evaluate(async () => {
		await Promise.all([400, 500, 600].map((weight) => document.fonts.load(`${weight} 13px "Libre Franklin Variable"`)));
		await document.fonts.ready;
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
	});
	await page.waitForFunction(() => [...document.images].every((image) => image.complete));
	for (let attempt = 0; attempt < 10; attempt++) {
		const atTop = await page.evaluate(async () => {
			const transcript = document.querySelector('[data-ref="transcript"]');
			if (!transcript) return true;
			transcript.scrollTo(0, 0);
			await new Promise((resolve) => setTimeout(resolve, 150));
			return transcript.scrollTop === 0;
		});
		if (atTop) break;
	}
	await page.mouse.move(width - 1, height - 1);
	await page.waitForTimeout(250);
}

async function compareElement(
	page: Page,
	element: MeasuredElement,
	{ scope, textSized, refs }: ScreenRoute,
): Promise<string[]> {
	const ref = refs?.[element.ref] ?? `[data-ref~="${element.ref}"]`;
	const ours = (scope ? page.locator(scope).locator(ref) : page.locator(ref)).first();
	if ((await ours.count()) === 0) return [`${element.ref}: missing data-ref`];
	const actual = await measure(ours);
	const out: string[] = [];
	const near = (a: number, b: number) => Math.abs(a - b) <= 1;
	const [mine, theirs] = [actual.box, element.box];
	const textual = textSized?.includes(element.ref);
	for (const side of textual ? (["y", "height"] as const) : (["x", "y", "width", "height"] as const))
		if (!near(mine[side], theirs[side]))
			out.push(`${element.ref} ${side}: ours ${round(mine[side])}, reference ${round(theirs[side])}`);
	if (textual && !near(mine.x, theirs.x) && !near(mine.x + mine.width, theirs.x + theirs.width))
		out.push(
			`${element.ref} anchor: ours ${round(mine.x)}..${round(mine.x + mine.width)}, reference ${round(theirs.x)}..${round(theirs.x + theirs.width)}`,
		);
	for (const key of STYLE_KEYS) {
		const [mine, theirs] = [normalize(actual.styles[key] ?? ""), normalize(element.styles[key] ?? "")];
		if (mine !== theirs) out.push(`${element.ref} ${key}: ours ${mine}, reference ${theirs}`);
	}
	return out;
}

const round = (n: number) => Math.round(n * 10) / 10;

async function measure(locator: Locator): Promise<{ box: MeasuredElement["box"]; styles: Record<string, string> }> {
	return locator.evaluate((el) => {
		const r = el.getBoundingClientRect();
		const cs = getComputedStyle(el);
		return {
			box: { x: r.x, y: r.y, width: r.width, height: r.height },
			styles: {
				color: cs.color,
				background: `${cs.backgroundColor} ${cs.backgroundImage}`.trim(),
				fontSize: cs.fontSize,
				fontWeight: cs.fontWeight,
				lineHeight: cs.lineHeight,
				borderRadius: cs.borderRadius,
				boxShadow: cs.boxShadow,
			},
		};
	});
}

export function normalize(value: string): string {
	return value
		.replace(
			/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/g,
			(_, r: string, g: string, b: string, a?: string) =>
				a === undefined || a === "1"
					? `rgb(${channel(r)}, ${channel(g)}, ${channel(b)})`
					: `rgba(${channel(r)}, ${channel(g)}, ${channel(b)}, ${a})`,
		)
		.replace(/ none$/, "")
		.replace(/-?\d*\.\d+/g, (n) => String(Math.round(Number(n) * 100) / 100))
		.trim();
}

const channel = (unit: string) => Math.round(Number(unit) * 255);
