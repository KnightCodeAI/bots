// This computer's voice on Windows, in Edge: the voices Windows has installed (Microsoft David, Zira…) are offered in a
// bot's Advanced tab, and a reply read aloud with one is really spoken by Windows, start to end. Runs only on Windows
// with Edge installed; the lines are said at volume 0, so the run is silent.
import { existsSync } from "node:fs";
import { expect, test } from "./fixtures.ts";

const EDGE = [
	"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
	"C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].some((path) => existsSync(path));

test.skip(process.platform !== "win32" || !EDGE, "Windows voices need Windows and Edge");
test.use({ channel: "msedge" });

test("Windows' own voices are offered, and one reads a reply aloud from start to end", async ({ page }) => {
	// Silence every line, and keep a record of what the speech engine did with it.
	await page.addInitScript(() => {
		const said: { text: string; voice: string; events: string[] }[] = [];
		(window as unknown as { __said: typeof said }).__said = said;
		const speak = speechSynthesis.speak.bind(speechSynthesis);
		speechSynthesis.speak = (line: SpeechSynthesisUtterance) => {
			line.volume = 0;
			const record = { text: line.text, voice: line.voice?.name ?? "", events: [] as string[] };
			said.push(record);
			for (const kind of ["start", "end", "error"] as const)
				line.addEventListener(kind, (event) =>
					record.events.push(kind === "error" ? `error:${(event as SpeechSynthesisErrorEvent).error}` : kind),
				);
			speak(line);
		};
	});
	await page.goto("/bots/reviewer?pane=details");
	const voices = await page.evaluate(
		() =>
			new Promise<string[]>((resolve) => {
				const names = () => speechSynthesis.getVoices().map((voice) => voice.name);
				if (names().length) return resolve(names());
				speechSynthesis.addEventListener("voiceschanged", () => resolve(names()), { once: true });
				setTimeout(() => resolve(names()), 5_000);
			}),
	);
	const windowsVoice = voices.find((name) => /^Microsoft \w+/.test(name) && !/Online/.test(name));
	expect(windowsVoice, `Edge lists Windows' voices (got: ${voices.join(", ")})`).toBeTruthy();

	// The bot's Advanced tab offers it.
	const pane = page.getByRole("complementary", { name: "Conversation details" });
	await pane.getByRole("tab", { name: "Advanced" }).click();
	const voice = pane.getByRole("combobox", { name: "Voice" });
	await voice.click();
	await page.getByRole("option", { name: `Computer: ${windowsVoice}`, exact: true }).click();
	await expect(voice).toHaveText(`Computer: ${windowsVoice}`);

	// A reply read aloud with it: Windows starts and finishes the line, and the message goes back to Read aloud.
	const message = page.locator(".kb-transcript .kb-entry--message:not(.kb-entry--user)").first();
	await message.hover();
	await message.getByRole("button", { name: "More message actions" }).click();
	await page.getByRole("menuitem", { name: "Read aloud" }).click();
	await expect
		.poll(() => page.evaluate(() => (window as unknown as { __said: { events: string[] }[] }).__said.at(-1)?.events), {
			timeout: 60_000,
		})
		.toEqual(["start", "end"]);
	const [line] = await page.evaluate(() => (window as unknown as { __said: { voice: string; text: string }[] }).__said);
	expect(line?.voice).toBe(windowsVoice);
	expect(line?.text.length).toBeGreaterThan(0);
	await message.hover();
	await message.getByRole("button", { name: "More message actions" }).click();
	await expect(page.getByRole("menuitem", { name: "Read aloud" })).toBeVisible();
});
