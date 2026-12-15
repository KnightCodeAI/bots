import { originMatches } from "@heygofer/core/computers";
import { describe, expect, it } from "vitest";
import { loginSite } from "../src/providers/public-suffix/tldts/index.ts";

describe("which pages a saved login fills on", () => {
	it("fills on the same site's sign-in subdomain, never on another site or a neighbour on a shared host", () => {
		expect(loginSite("accounts.shop.example.co.uk")).toBe("example.co.uk");
		expect(originMatches(loginSite, "https://accounts.example.com/login", "https://example.com")).toBe(true);
		expect(originMatches(loginSite, "https://example.com.evil.test/login", "https://example.com")).toBe(false);
		expect(originMatches(loginSite, "http://accounts.example.com/login", "https://example.com")).toBe(false);
		expect(originMatches(loginSite, "https://bob.github.io/", "https://alice.github.io")).toBe(false);
	});

	it("tells sites apart by the Public Suffix List, private suffixes included", () => {
		expect(originMatches(loginSite, "https://b.up.railway.app/login", "https://a.up.railway.app")).toBe(false);
		expect(originMatches(loginSite, "https://tax.service.gov.uk/login", "https://passport.service.gov.uk")).toBe(false);
		expect(loginSite("shop.example.com.au")).toBe("example.com.au");
		expect(loginSite("Example.com.")).toBe("example.com");
		expect(loginSite("192.168.1.5")).toBe("192.168.1.5");
		expect(loginSite("localhost")).toBe("localhost");
	});

	it("fills on another site only once the owner allowed that exact site", () => {
		expect(originMatches(loginSite, "https://sso.parent.example/login", "https://shop.example")).toBe(false);
		expect(
			originMatches(loginSite, "https://sso.parent.example/login", "https://shop.example", [
				"https://sso.parent.example",
			]),
		).toBe(true);
	});
});
