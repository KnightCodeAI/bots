export interface ChromeOptions {
	profileDir: string;
	debugPort: number;
	language?: string;
	proxy?: string;
}

export function chromeFlags(options: ChromeOptions): string[] {
	const language = options.language ?? "en-US";
	return [
		`--user-data-dir=${options.profileDir}`,
		"--remote-debugging-address=127.0.0.1",
		`--remote-debugging-port=${options.debugPort}`,
		// The container is the sandbox: user namespaces are not available inside it. Each bot's Chrome still runs as
		// that bot's own OS user, so profiles and processes stay apart.
		"--no-sandbox",
		// Without it Chrome shows a warning bar about --no-sandbox on every window the owner watches.
		"--test-type",
		"--no-first-run",
		"--no-default-browser-check",
		"--disable-dev-shm-usage",
		"--password-store=basic",
		"--restore-last-session",
		"--window-position=0,0",
		"--window-size=1280,800",
		`--lang=${language}`,
		`--accept-lang=${language},${language.split("-")[0]}`,
		"--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
		...(options.proxy ? [`--proxy-server=${options.proxy}`, "--disable-quic"] : []),
	];
}
