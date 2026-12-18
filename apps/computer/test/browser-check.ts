const [base, token, user] = process.argv.slice(2);
if (!base || !token || !user) throw new Error("usage: browser-check.ts <bridge URL> <token> <bot user>");
const SITE = "http://127.0.0.1:8765";

type Result = {
	url?: string;
	title?: string;
	snapshot?: string;
	error?: string;
	tabs?: { id: string; url: string; active: boolean }[];
	tabNote?: string;
	image?: { data: string };
	value?: string;
	more?: number;
	downloads?: string[];
	challenge?: string;
	signIn?: "password" | "code";
	uncertain?: boolean;
	frames?: string[];
	also?: Result[];
	element?: { ref: string; role: string; name: string; submits?: { role: string; name: string; text?: string } };
	recording?: { active: boolean; startedAt?: number; path?: string; seconds?: number; bytes?: number; note?: string; data?: string };
};

async function browser(request: Record<string, unknown>): Promise<Result> {
	const response = await fetch(`${base}/browser?user=${user}`, {
		method: "POST",
		headers: { "x-bridge-token": token!, "content-type": "application/json" },
		body: JSON.stringify(request),
	});
	if (!response.ok) throw new Error(`${request.action}: HTTP ${response.status} ${await response.text()}`);
	return (await response.json()) as Result;
}

let failed = 0;
function check(name: string, ok: unknown, detail?: unknown): void {
	if (ok) console.log(`ok: ${name}`);
	else {
		failed++;
		console.log(`FAIL: ${name}${detail === undefined ? "" : ` — ${typeof detail === "string" ? detail.slice(0, 600) : JSON.stringify(detail).slice(0, 600)}`}`);
	}
}

function ref(snapshot: string | undefined, role: string, name: string): string {
	const line = (snapshot ?? "").split("\n").find((text) => text.includes(`] ${role} "${name}`));
	const found = line && /\[(\d+)\]/.exec(line)?.[1];
	if (!found) throw new Error(`no ${role} "${name}" in:\n${snapshot}`);
	return found;
}

const opened = await browser({ action: "navigate", url: `${SITE}/` });
check("opens the page", opened.url === `${SITE}/`, opened);
let page = await browser({ action: "snapshot" });
check("reads the page text", page.snapshot?.includes("Hello fixture"), page.snapshot);
check("says how much text is left", (page.more ?? 0) > 0, page.more);
check("shows the frame's words and elements", page.snapshot?.includes("Inside the frame") && page.snapshot.includes('button "Frame button"'), page.snapshot);
const rest = await browser({ action: "snapshot", offset: page.more });
check("reads on from the offset", rest.snapshot?.includes("word1005") && !rest.snapshot.includes("Hello fixture"), rest.snapshot?.slice(0, 300));
const part = await browser({ action: "snapshot", selector: "#out" });
check("reads one part of the page", part.snapshot?.includes("Not yet") && !part.snapshot.includes("Hello fixture"), part.snapshot);
const missing = await browser({ action: "snapshot", selector: "#nothing-here" });
check("says when the selector matches nothing", missing.error?.includes("matches the selector"), missing);

page = await browser({ action: "snapshot" });
const clicked = await browser({ action: "act", ref: ref(page.snapshot, "button", "Go"), do: "click" });
check("a click shows what changed", clicked.snapshot?.includes("Changes on the page") && clicked.snapshot.includes("Clicked!"), clicked.snapshot);
const again = await browser({ action: "act", ref: ref(page.snapshot, "button", "Go"), do: "click" });
check("a click that changes nothing says so", again.snapshot?.includes("did not change"), again.snapshot);
const doubled = await browser({ action: "act", ref: ref(page.snapshot, "button", "Double"), do: "double_click" });
check("a double click", doubled.snapshot?.includes("Double clicked!"), doubled.snapshot);
await browser({ action: "act", ref: ref(page.snapshot, "checkbox", "Agree"), do: "check" });
check("check ticks a box", (await browser({ action: "evaluate", script: "document.getElementById('cb').checked" })).value === "true");
const already = await browser({ action: "act", ref: ref(page.snapshot, "checkbox", "Agree"), do: "check" });
check("check on a ticked box does nothing", already.snapshot?.includes("already"), already);
await browser({ action: "act", ref: ref(page.snapshot, "checkbox", "Agree"), do: "uncheck" });
check("uncheck clears it", (await browser({ action: "evaluate", script: "document.getElementById('cb').checked" })).value === "false");
await browser({ action: "act", ref: ref(page.snapshot, "combobox", "Size"), do: "select", text: "L" });
check("select picks an option", (await browser({ action: "evaluate", script: "document.getElementById('size').value" })).value === '"L"');

const upload = await browser({ action: "upload", ref: ref(page.snapshot, "button", "Attach"), paths: [`/home/${user}/up.txt`] });
check("uploads a file from the bot's home", upload.snapshot?.includes("Got up.txt"), upload);
const outside = await browser({ action: "upload", ref: ref(page.snapshot, "button", "Attach"), paths: ["/etc/passwd"] });
check("refuses files outside the bot's folders", outside.error?.includes("cannot be uploaded"), outside);

const whole = await browser({ action: "screenshot" });
const element = await browser({ action: "screenshot", ref: ref(page.snapshot, "button", "Go") });
check("pictures the page", (whole.image?.data.length ?? 0) > 5_000, whole.error);
check("pictures one element, smaller", (element.image?.data.length ?? 0) > 100 && (element.image?.data.length ?? 0) < (whole.image?.data.length ?? 0), element.error);
check("evaluates an expression", (await browser({ action: "evaluate", script: "1 + 1" })).value === "2");
const thrown = await browser({ action: "evaluate", script: "nope()" });
check("reports a failing script", thrown.error?.includes("The script failed"), thrown);

await browser({ action: "act", ref: ref(page.snapshot, "button", "Later"), do: "click" });
const waited = await browser({ action: "wait", text: "Late text", ms: 5_000 });
check("waits for text", !waited.error && waited.snapshot?.includes("Late text"), waited);
const gaveUp = await browser({ action: "wait", text: "Never shows", ms: 500 });
check("says when the text did not show", gaveUp.error?.includes("did not show"), gaveUp);

const download = await browser({ action: "act", ref: ref(page.snapshot, "link", "Get file"), do: "click" });
check("a click that downloads names the file", download.downloads?.some((file) => file.endsWith("/file.txt")), download);
const folder = await browser({ action: "downloads" });
check("lists the downloads folder", folder.downloads?.[0]?.endsWith("/file.txt"), folder);

const popup = await browser({ action: "act", ref: ref(page.snapshot, "link", "Open popup"), do: "click" });
check("follows a tab the page opened", popup.url === `${SITE}/popup` && popup.tabNote?.includes("new tab"), popup);
const tabs = await browser({ action: "tabs" });
check("lists two tabs, the popup current", tabs.tabs?.length === 2 && tabs.tabs.find((tab) => tab.active)?.url === `${SITE}/popup`, tabs);
const first = tabs.tabs!.find((tab) => !tab.active)!;
const back = await browser({ action: "tab", id: first.id });
check("switches back to the first tab", back.url === `${SITE}/` && back.snapshot?.includes("Hello fixture"), back);
const popupTab = tabs.tabs!.find((tab) => tab.active)!;
const closed = await browser({ action: "tab", id: popupTab.id, close: true });
check("closes a tab", closed.tabs?.length === 1, closed);

page = await browser({ action: "snapshot" });
check("names a password box on the page", page.signIn === "password", page);
await browser({ action: "fill", ref: ref(page.snapshot, "textbox", "Password"), secret: "s3cret" });
const refused = await browser({ action: "evaluate", script: "document.querySelector('input[type=password]').value" });
check("no scripts on a page holding a filled login", refused.error?.includes("login was filled") && !JSON.stringify(refused).includes("s3cret"), refused);

const challenge = await browser({ action: "navigate", url: `${SITE}/challenge`, newTab: true });
check("opens a page in a new tab", challenge.tabNote?.includes("new tab") && challenge.url === `${SITE}/challenge`, challenge);
const checked = await browser({ action: "snapshot" });
check("names a security check", checked.challenge?.includes("Cloudflare"), checked);
check("a page with no sign-in names none", checked.signIn === undefined, checked);
await browser({ action: "navigate", url: `${SITE}/verify` });
const code = await browser({ action: "snapshot" });
check("names a box for a one-time code", code.signIn === "code", code);
await browser({ action: "navigate", url: `${SITE}/hidden` });
const hidden = await browser({ action: "snapshot" });
check("a hidden password box is no sign-in", hidden.snapshot?.includes("Nothing to sign in to") && hidden.signIn === undefined, hidden);

const asked = await browser({ action: "navigate", url: `${SITE}/auth` });
check("names a site's own sign-in prompt", asked.error?.includes("own username and password"), asked);
const where = await browser({ action: "location" });
check("the page is where the sign-in is going", where.url === `${SITE}/auth`, where);
await browser({ action: "fill", ref: "auth:username", secret: "u" });
const signedIn = await browser({ action: "fill", ref: "auth:password", secret: "pw" });
check("answers the sign-in prompt", signedIn.snapshot?.includes("Signed in by HTTP"), signedIn);

const slowStart = Date.now();
const slow = await browser({ action: "navigate", url: `${SITE}/slow-image` });
const slowMs = Date.now() - slowStart;
check(`opens a page without waiting for its images (${slowMs} ms)`, slow.title === "Slow image" && slowMs < 5_000, { ...slow, slowMs });

const builtStart = Date.now();
await browser({ action: "navigate", url: `${SITE}/script-page` });
const builtMs = Date.now() - builtStart;
const built = await browser({ action: "snapshot" });
check(`opens a page once its scripts have built it (${builtMs} ms)`, built.snapshot?.includes("Rendered by script") && builtMs < 8_000, { builtMs, snapshot: built.snapshot });

await browser({ action: "navigate", url: `${SITE}/hang` });
page = await browser({ action: "snapshot" });
await browser({ action: "act", ref: ref(page.snapshot, "button", "Freeze"), do: "click" }).catch(() => undefined);
const stuck = await browser({ action: "snapshot" });
check("a frozen page is reported", stuck.error?.includes("not answering"), stuck);
const reopened = await browser({ action: "snapshot" });
check("a page frozen again is opened again", reopened.error?.includes("closed and opened again") && reopened.url === `${SITE}/hang`, reopened);

await browser({ action: "navigate", url: `${SITE}/` });
const spot = await browser({
	action: "evaluate",
	script:
		"(() => { const box = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Go').getBoundingClientRect(); const side = (outerWidth - innerWidth) / 2; return [(screenX + side + box.left + box.width / 2) / screen.width, (screenY + outerHeight - innerHeight - side + box.top + box.height / 2) / screen.height]; })()",
});
const [spotX, spotY] = JSON.parse(spot.value ?? "[0,0]") as number[];
const pointed = (await browser({ action: "point", x: spotX, y: spotY })) as Result & { element?: { ref: string; role: string; name: string; selector?: string } };
check("finds the element the owner points at", pointed.element?.role === "button" && pointed.element.name === "Go" && Boolean(pointed.element.selector), pointed);
const sameRef = await browser({ action: "act", ref: pointed.element?.ref ?? "0", do: "hover" });
check("its ref works for the bot's steps", !sameRef.error, sameRef);
const offPage = await browser({ action: "point", x: 0.5, y: 0.01 });
check("a spot off the page says so", offPage.error?.includes("not on the page"), offPage);

await browser({ action: "navigate", url: `${SITE}/` });
const started = await browser({ action: "record" });
check("starts a video of the tab", started.recording?.active === true && (started.recording.startedAt ?? 0) > 0, started);
const twice = await browser({ action: "record" });
check("a second start keeps the one running", twice.recording?.note?.includes("already"), twice);
for (let i = 0; i < 4; i++) {
	await browser({ action: "evaluate", script: `document.body.style.background = '${["#fdd", "#dfd", "#ddf", "#ffd"][i]}'` });
	await Bun.sleep(600);
}
const video = await browser({ action: "record", stop: true });
const bytes = Uint8Array.from(atob(video.recording?.data ?? ""), (c) => c.charCodeAt(0));
check("stops into an MP4 file in the bot's Videos", video.recording?.path?.startsWith(`/home/${user}/Videos/tab-`) && video.recording.path.endsWith(".mp4"), video.recording?.path);
check("the video is long enough and comes back with the answer", (video.recording?.seconds ?? 0) >= 2 && bytes.length === video.recording?.bytes && bytes.length > 2_000, { ...video.recording, data: bytes.length });
check("the file is an MP4", new TextDecoder().decode(bytes.slice(4, 8)) === "ftyp", new TextDecoder().decode(bytes.slice(0, 12)));
const none = await browser({ action: "record", stop: true });
check("stopping again says nothing records", none.recording?.note === "Not recording." && !none.recording.path, none);
await browser({ action: "record" });
await Bun.sleep(1_200);
const beforeSave = await fetch(`${base}/export`, { method: "POST", headers: { "x-bridge-token": token! } });
await beforeSave.arrayBuffer();
const kept = await browser({ action: "record", stop: true });
check("a video running at a save is kept", kept.recording?.note?.includes("saved") && (kept.recording.bytes ?? 0) > 0, { ...kept.recording, data: undefined });

await browser({ action: "navigate", url: `${SITE}/` });
await browser({ action: "evaluate", script: "document.cookie = 'sid=kept; path=/'" });
const saved = await fetch(`${base}/export`, { method: "POST", headers: { "x-bridge-token": token! } });
check("the workspace saves", saved.ok, saved.status);
await saved.arrayBuffer();
await browser({ action: "navigate", url: `${SITE}/` });
const cookie = await browser({ action: "evaluate", script: "document.cookie" });
check("a session cookie lasts through the save", cookie.value?.includes("sid=kept"), cookie);

await browser({ action: "navigate", url: `${SITE}/buy` });
page = await browser({ action: "snapshot" });
const pay = await browser({ action: "snapshot", element: ref(page.snapshot, "button", "Place order") });
check("names one control", pay.element?.role === "button" && pay.element.name === "Place order" && pay.url === `${SITE}/buy` && !pay.snapshot, pay);
const inside = await browser({ action: "snapshot", element: ref(page.snapshot, "heading", "Place order") });
check("names the button around what is inside it", inside.element?.role === "button" && inside.element.name === "Place order", inside);
const submit = await browser({ action: "snapshot", element: ref(page.snapshot, "button", "Subscribe") });
check("names a submit field", submit.element?.role === "button" && submit.element.name === "Subscribe", submit);
const bare = /\[(\d+)\] button$/m.exec(page.snapshot ?? "")?.[1];
check("says when a button has no name", bare && (await browser({ action: "snapshot", element: bare })).element?.name === "", bare);
check("says a payment form shows", pay.frames?.includes("js.stripe.com"), pay);
await browser({ action: "evaluate", script: "document.getElementById('pay').querySelector('h2').textContent = 'Pay now'" });
const renamed = await browser({ action: "snapshot", element: pay.element!.ref });
check("names it as it is now", renamed.element?.name === "Pay now", renamed);
const afterLook = await browser({ action: "act", ref: pay.element!.ref, do: "click" });
check("looking does not hide what changed since the last view", afterLook.snapshot?.includes("Pay now"), afterLook.snapshot);
const old = pay.element!.ref;
await browser({ action: "navigate", url: `${SITE}/` });
await browser({ action: "snapshot" });
check("refuses a control from an older page", (await browser({ action: "snapshot", element: old })).error?.includes("older version"));
check("says where it is without a control", (await browser({ action: "snapshot", element: "page" })).url === `${SITE}/`);

const titleNow = async () => (await browser({ action: "evaluate", script: "document.title" })).value ?? "";
const desktop = async (request: Record<string, unknown>) => {
	const response = await fetch(`${base}/desktop?user=${user}`, {
		method: "POST",
		headers: { "x-bridge-token": token!, "content-type": "application/json" },
		body: JSON.stringify(request),
	});
	if (!response.ok) throw new Error(`desktop: HTTP ${response.status}`);
	await Bun.sleep(700);
};
await browser({ action: "navigate", url: `${SITE}/covered` });
page = await browser({ action: "snapshot" });
const edit = ref(page.snapshot, "button", "Edit address");
const plain = await browser({ action: "snapshot", element: edit });
check("names a button far down the page", plain.element?.name === "Edit address", plain);
const field = ref(page.snapshot, "textbox", "Quantity");
const typedIn = await browser({ action: "snapshot", element: field, keys: true });
check("says which button Enter in a field presses", typedIn.element?.role === "textbox" && typedIn.element.submits?.text === "Order it", typedIn);
const entered = await browser({ action: "act", ref: field, do: "press", text: "Enter", expect: { role: "textbox", name: "Quantity" } });
check("presses Enter where it was told", !entered.error && (await titleNow()).includes("sent"), entered);
await browser({ action: "evaluate", script: "document.getElementById('bar').style.display = 'block'" });
const covered = await browser({ action: "snapshot", element: edit });
check("names what covers a button, since that takes the click", covered.element?.name === "Place order", covered);
const missed = await browser({ action: "act", ref: edit, do: "click", expect: { role: "button", name: "Edit address" } });
check("does not click through to another control", missed.error?.startsWith("Nothing was pressed") && !(await titleNow()).includes("placed"), missed);
await browser({ action: "evaluate", script: "document.getElementById('bar').style.display = 'none'" });
const scrolledTo = (await browser({ action: "evaluate", script: "scrollY" })).value;
check("the page is scrolled for these checks", Number(scrolledTo) > 1000, scrolledTo);
const swapped = await browser({ action: "act", ref: ref(page.snapshot, "button", "Next"), do: "click", expect: { role: "button", name: "Next" } });
check("does not click a control that changed its words", swapped.error?.startsWith("Nothing was pressed") && !(await titleNow()).includes("swapped"), swapped);
const pressed = await browser({ action: "act", ref: edit, do: "click", expect: { role: "button", name: "Edit address" } });
check("clicks the control it was told", !pressed.error && (await titleNow()).includes("edited"), pressed);

await browser({ action: "evaluate", script: "JSON.stringify = () => '[\"https://elsewhere.example/\",\"Elsewhere\"]'; document.querySelector('button').focus()" });
const trusted = await browser({ action: "snapshot", element: edit });
check("a page cannot lie about its address", trusted.url === `${SITE}/covered` && trusted.title === "edited", trusted);

await browser({ action: "navigate", url: `${SITE}/buy`, newTab: true });
await browser({ action: "evaluate", script: "document.getElementById('pay').focus()" });
const focused = await browser({ action: "snapshot", element: "focus" });
check("names the control that has the focus", focused.element?.name === "Place order" && focused.url === `${SITE}/buy`, focused);
await desktop({ action: "key", keys: ["ctrl+l"] });
const bar = await browser({ action: "snapshot", element: "focus" });
check("names no control when the address bar has the focus", !bar.element && bar.url === `${SITE}/buy`, bar);
await desktop({ action: "key", keys: ["Escape", "Escape"] });
await browser({ action: "evaluate", script: "document.getElementById('pay').style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh'" });
const onTab = await browser({ action: "point", x: 0.5, y: 0.6, press: true });
check("names what a desktop click lands on", onTab.element?.name === "Place order" && onTab.url === `${SITE}/buy` && !onTab.also, onTab);
await desktop({ action: "key", keys: ["ctrl+Tab"] });
const shown = await browser({ action: "point", x: 0.5, y: 0.6, press: true });
check("reads the tab that shows, not the bot's own", Boolean(shown.url) && shown.url !== `${SITE}/buy` && shown.element?.name !== "Place order", shown);
await desktop({ action: "key", keys: ["ctrl+shift+Tab"] });
const backOn = await browser({ action: "snapshot", element: "focus" });
check("follows the tab back", backOn.url === `${SITE}/buy`, backOn);

if (failed) {
	console.log(`${failed} BROWSER CHECKS FAILED`);
	process.exit(1);
}
console.log("BROWSER CHECK PASSED");
process.exit(0);
