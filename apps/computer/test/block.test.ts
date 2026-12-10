import { describe, expect, it } from "vitest";
import { blockOf, challengeOf, onSite } from "../bridge/page.ts";

describe("a page that blocks the bot", () => {
	it("names firewall block pages", () => {
		expect(blockOf("Attention Required! | Cloudflare", "Sorry, you have been blocked", 403, [])).toMatch(/Cloudflare blocks/);
		expect(blockOf("Access Denied", "You don't have permission to access this server. Reference #18.abc", 403, [])).toMatch(
			/firewall denies/,
		);
	});

	it("reads a short page whose point is refusing bots, and a near-empty 403 or 429", () => {
		expect(blockOf("Sorry", "Our systems have detected unusual traffic from your computer network.", 200, [])).toContain(
			"unusual traffic",
		);
		expect(blockOf("", "Forbidden", 403, [])).toBe("The site answered 403 (forbidden).");
		expect(blockOf("", "Slow down", 429, [])).toBe("The site answered 429 (too many requests).");
	});

	it("leaves ordinary pages, long articles that mention bots, and pages with a CAPTCHA alone", () => {
		expect(blockOf("News", "x".repeat(3000) + " too many requests", 200, [])).toBeUndefined();
		expect(blockOf("Home", "Welcome to the shop", 200, [])).toBeUndefined();
		expect(blockOf("Verify", "Unusual traffic. Please solve the CAPTCHA.", 200, ["https://www.google.com/recaptcha/api2/anchor"])).toBeUndefined();
		expect(challengeOf("Just a moment...", "", [])).toMatch(/Cloudflare check/);
	});
});

describe("cookies a sign-out removes", () => {
	it("takes the site's cookies, its subdomains', and a parent domain's that the site is sent", () => {
		expect(onSite("accounts.example.com", "accounts.example.com")).toBe(true);
		expect(onSite(".mail.accounts.example.com", "accounts.example.com")).toBe(true);
		expect(onSite(".example.com", "accounts.example.com")).toBe(true);
		expect(onSite("example.com", "accounts.example.com")).toBe(false);
		expect(onSite(".other.example.com", "accounts.example.com")).toBe(false);
		expect(onSite(".notexample.com", "example.com")).toBe(false);
	});
});
