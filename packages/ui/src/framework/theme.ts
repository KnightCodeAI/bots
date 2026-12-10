import { useSyncExternalStore } from "react";
import type { Theme } from "./tokens/tokens.ts";

const LIGHT = "(prefers-color-scheme: light)";

export function useResolvedTheme(): Theme {
	return useSyncExternalStore(subscribe, currentTheme, () => "dark");
}

export function currentTheme(): Theme {
	const forced = document.documentElement.dataset.theme;
	if (forced === "dark" || forced === "light") return forced;
	return window.matchMedia(LIGHT).matches ? "light" : "dark";
}

function subscribe(onChange: () => void): () => void {
	const media = window.matchMedia(LIGHT);
	media.addEventListener("change", onChange);
	const observer = new MutationObserver(onChange);
	observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
	return () => {
		media.removeEventListener("change", onChange);
		observer.disconnect();
	};
}

export type ThemePreference = "system" | "light" | "dark";

const THEME_KEY = "kb.theme";

export function getThemePreference(): ThemePreference {
	try {
		const value = localStorage.getItem(THEME_KEY);
		return value === "light" || value === "dark" ? value : "system";
	} catch {
		return "system";
	}
}

export function setThemePreference(preference: ThemePreference): void {
	try {
		if (preference === "system") localStorage.removeItem(THEME_KEY);
		else localStorage.setItem(THEME_KEY, preference);
	} catch {}
	applyThemePreference(preference);
}

export function applyThemePreference(preference = getThemePreference()): void {
	if (preference === "system") delete document.documentElement.dataset.theme;
	else document.documentElement.dataset.theme = preference;
}
