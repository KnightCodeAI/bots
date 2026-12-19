export function safeNext(next: string | null | undefined): string {
	if (!next || !next.startsWith("/")) return "/";
	const base = "https://bots.invalid";
	let url: URL;
	try {
		url = new URL(next, base);
	} catch {
		return "/";
	}
	return url.origin === base && !url.pathname.startsWith("//") ? `${url.pathname}${url.search}${url.hash}` : "/";
}
