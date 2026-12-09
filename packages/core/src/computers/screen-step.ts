import type { BrowserRequest, DesktopRequest } from "./browser-tools.ts";

const MAX = 60;

function site(url: string): string | undefined {
	try {
		const host = new URL(url).hostname.replace(/^www\./, "");
		return host || undefined;
	} catch {
		return undefined;
	}
}

function keys(names: string[]): string {
	return names
		.map((name) => (name.length === 1 ? name.toUpperCase() : name.charAt(0).toUpperCase() + name.slice(1)))
		.join("+");
}

const clip = (label: string) => (label.length > MAX ? `${label.slice(0, MAX - 1)}…` : label);

export function browserStepLabel(request: BrowserRequest): string | undefined {
	switch (request.action) {
		case "navigate": {
			const name = site(request.url);
			return clip(name ? `Opening ${name}` : "Opening a page");
		}
		case "act":
			switch (request.do) {
				case "click":
				case "double_click":
				case "right_click":
					return "Clicking";
				case "type":
					return "Typing";
				case "select":
					return "Choosing an option";
				case "press":
					return clip(request.text ? `Pressing ${keys(request.text.split("+"))}` : "Pressing a key");
				case "hover":
					return "Pointing";
				case "scroll":
					return "Scrolling";
				case "check":
					return "Ticking a box";
				case "uncheck":
					return "Clearing a box";
				case "drag":
					return "Dragging";
			}
			return undefined;
		case "fill":
			return "Filling in a sign-in";
		case "snapshot":
			return "Reading the page";
		case "screenshot":
			return "Looking at the page";
		case "dialog":
			return "Answering the page";
		case "tab":
			return request.close ? "Closing a tab" : "Switching tabs";
		case "wait":
			return "Waiting for the page";
		case "upload":
			return "Uploading a file";
		default:
			return undefined;
	}
}

export function desktopStepLabel(request: DesktopRequest): string {
	switch (request.action) {
		case "screenshot":
			return "Looking at the screen";
		case "click":
		case "double_click":
			return "Clicking";
		case "move":
			return "Moving the pointer";
		case "type":
			return "Typing";
		case "key":
			return clip(`Pressing ${keys(request.keys)}`);
		case "scroll":
			return "Scrolling";
		case "drag":
			return "Dragging";
	}
}
