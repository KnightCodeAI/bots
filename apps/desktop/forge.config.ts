import { cpSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { MakerDeb } from "@electron-forge/maker-deb";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { MakerZIP } from "@electron-forge/maker-zip";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import type { ForgeConfig } from "@electron-forge/shared-types";
import { FuseV1Options, FuseVersion } from "@electron/fuses";
import { writeIcons } from "./scripts/icons.ts";

const root = import.meta.dirname;
const icon = writeIcons(join(root, "build", "icons"));

function select7zip(): void {
	const vendor = join(dirname(createRequire(import.meta.url).resolve("electron-winstaller/package.json")), "vendor");
	for (const ext of ["exe", "dll"]) {
		const to = join(vendor, `7z.${ext}`);
		if (!existsSync(to)) cpSync(join(vendor, `7z-${process.arch}.${ext}`), to);
	}
}

const config: ForgeConfig = {
	hooks: {
		preMake: async () => {
			if (process.platform === "win32") select7zip();
		},
	},
	packagerConfig: {
		asar: true,
		name: "KnightCode Bots",
		executableName: "knightcode-bots",
		appBundleId: "dev.knightcode.bots",
		win32metadata: { CompanyName: "KnightCode", ProductName: "KnightCode Bots" },
		icon,
		ignore: (path: string) => path !== "" && path !== "/package.json" && !/^\/dist(\/|$)/.test(path),
		protocols: [{ name: "KnightCode Bots", schemes: ["knightcode-bots"] }],
		osxSign: {
			identity: "-",
			identityValidation: false,
			continueOnError: false,
			optionsForFile: () => ({ hardenedRuntime: false }),
		},
	},
	makers: [
		new MakerSquirrel({ name: "KnightCodeBots", title: "KnightCode Bots", authors: "KnightCode", setupIcon: `${icon}.ico` }),
		new MakerZIP({}, ["darwin", "linux"]),
		new MakerDeb({
			options: {
				name: "knightcode-bots",
				productName: "KnightCode Bots",
				bin: "knightcode-bots",
				icon: `${icon}.png`,
				categories: ["Office"],
				mimeType: ["x-scheme-handler/knightcode-bots"],
				maintainer: "KnightCode",
			},
		}),
	],
	plugins: [
		new FusesPlugin({
			version: FuseVersion.V1,
			[FuseV1Options.RunAsNode]: false,
			[FuseV1Options.EnableCookieEncryption]: true,
			[FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
			[FuseV1Options.EnableNodeCliInspectArguments]: false,
			[FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
			[FuseV1Options.OnlyLoadAppFromAsar]: true,
		}),
	],
};

export default config;
