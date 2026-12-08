// A sign-in page that comes back after the bot filled a saved login: the site's words say whether the login itself was
// refused, or the trouble is passing.
import { expect, it } from "vitest";
import { loginRefusal } from "../src/bots/bot-computer.ts";

const filled = { origin: "https://news.example", code: false, at: 1_000 };
const page = (text: string) => ({
	url: "https://news.example/login",
	signIn: "password" as const,
	snapshot: `Page text:\n${text}\n\nElements:\n[1] textbox "Email"`,
});

it("names a refused login, a passing problem, and says nothing otherwise", () => {
	expect(loginRefusal(page("Incorrect email or password."), filled, 2_000)).toContain("the saved login is wrong");
	expect(loginRefusal(page("Too many attempts. Try again later."), filled, 2_000)).toContain("looks passing");
	expect(loginRefusal(page("Sign in to News"), filled, 2_000)).toBeUndefined();
	// Another site, a page that no longer asks to sign in, or long after the fill: not an answer to it.
	expect(
		loginRefusal({ ...page("Incorrect password."), url: "https://other.example/login" }, filled, 2_000),
	).toBeUndefined();
	expect(loginRefusal({ ...page("Incorrect password."), signIn: undefined }, filled, 2_000)).toBeUndefined();
	expect(loginRefusal(page("Incorrect password."), filled, 10 * 60_000)).toBeUndefined();
});
