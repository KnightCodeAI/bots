import { app, autoUpdater, dialog } from "electron";

export const RELEASES_FEED = "https://github.com/KnightCodeAI/heygofer/releases/latest/download";

const FIRST_CHECK_MS = 30_000;
const CHECK_EVERY_MS = 6 * 60 * 60_000;

export type UpdateState = "unsupported" | "idle" | "checking" | "downloading" | "ready" | "current" | "failed";

export function updatesSupported(platform: NodeJS.Platform, packaged: boolean): boolean {
	return platform === "win32" && packaged;
}

export class Updates {
	state: UpdateState;
	#manual = false;

	constructor(feed: string) {
		this.state = updatesSupported(process.platform, app.isPackaged) ? "idle" : "unsupported";
		if (this.state === "unsupported") return;
		autoUpdater.setFeedURL({ url: feed });
		autoUpdater.on("checking-for-update", () => (this.state = "checking"));
		autoUpdater.on("update-available", () => (this.state = "downloading"));
		autoUpdater.on("update-not-available", () => {
			this.state = "current";
			if (this.#manual) void dialog.showMessageBox({ message: `HeyGofer ${app.getVersion()} is the newest version.` });
			this.#manual = false;
		});
		autoUpdater.on("error", (error) => {
			this.state = "failed";
			console.error("update check", error);
			if (this.#manual)
				void dialog.showMessageBox({ type: "warning", message: "Could not check for updates.", detail: error.message });
			this.#manual = false;
		});
		autoUpdater.on("update-downloaded", (_event, notes, name) => {
			this.state = "ready";
			this.#manual = false;
			void dialog
				.showMessageBox({
					message: `${name || "A new version of HeyGofer"} is ready.`,
					detail: "Restart HeyGofer to use it, or it is used the next time HeyGofer starts.",
					buttons: ["Restart now", "Later"],
					defaultId: 0,
					cancelId: 1,
				})
				.then(({ response }) => {
					if (response === 0) autoUpdater.quitAndInstall();
				});
		});
	}

	start(): void {
		if (this.state === "unsupported") return;
		setTimeout(() => this.check(false), FIRST_CHECK_MS);
		setInterval(() => this.check(false), CHECK_EVERY_MS);
	}

	check(manual: boolean): void {
		if (this.state === "unsupported" || this.state === "checking" || this.state === "downloading") return;
		if (this.state === "ready") {
			autoUpdater.quitAndInstall();
			return;
		}
		this.#manual = manual;
		autoUpdater.checkForUpdates();
	}
}
