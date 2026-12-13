export const KEPT_OUT_APPS: readonly (readonly [RegExp, string])[] = [
	[/^(knightcode|knightcode bots|knightcode-bots|heygofer|electron)$/, "the KnightCode app"],
	[
		/^(cmd|powershell|powershell_ise|pwsh|windowsterminal|wt|conhost|openconsole|wsl|wslhost|bash|zsh|fish|sh|mintty|wezterm|wezterm-gui|alacritty|terminal|iterm|iterm2|warp|kitty|ghostty|hyper|tabby|rio|xterm|uxterm|urxvt|rxvt|gnome-terminal|gnome-terminal-server|konsole|tilix|terminator|xfce4-terminal|lxterminal|mate-terminal|qterminal|terminology|foot|sakura|guake|yakuake|ptyxis|kgx)$/,
		"a terminal",
	],
	[
		/^(wscript|cscript|mshta|rundll32|regsvr32|pythonw?[\d.]*|node|osascript|script editor|automator|shortcuts|perl|ruby)$/,
		"an app that runs scripts or commands",
	],
	[
		/^(taskmgr|regedit|mmc|control|systemsettings|consent|credentialuibroker|logonui|lockapp|sechealthui|securityhealthsystray|gpedit|msconfig|services|quickassist|msra|mstsc|perfmon|resmon|eventvwr|useraccountcontrolsettings|netplwiz|pickerhost|explorer dialog|system settings|system preferences|securityagent|coreautha|coreauthuiagent|loginwindow|keychain access|activity monitor|installer|disk utility|directory utility|migration assistant|screen sharing|gnome-control-center|gnome-system-monitor|plasma-systemmonitor|ksysguard|xfce4-settings-manager|xfce4-taskmanager|polkit-gnome-authentication-agent-1|polkit-kde-authentication-agent-1|polkit-mate-authentication-agent-1|lxpolkit|lxqt-policykit-agent|gcr-prompter|pinentry.*|seahorse|kwalletmanager5?|gnome-disks|gparted|synaptic|gnome-software|software-properties-gtk|update-manager)$/,
		"system settings or a security prompt",
	],
	[
		/^(1password|bitwarden|keepass|keepassxc|lastpass|dashlane|keeper.*|enpass|nordpass|roboform.*|protonpass|proton pass|passwords)$/,
		"a password manager",
	],
	[/^(ledger live|exodus|electrum.*|trezor suite|.*wallet.*)$/, "a crypto wallet"],
];

export const VIEW_ONLY_APPS: readonly (readonly [RegExp, string])[] = [
	[
		/^(chrome|google chrome|google-chrome|msedge|microsoft edge|microsoft-edge|firefox|firefox-esr|brave|brave browser|brave-browser|opera|vivaldi|arc|librewolf|zen|chromium|chromium-browser|iexplore|waterfox|thorium|safari|orion|epiphany|falkon|qutebrowser)$/,
		"a web browser (use your own computer's browser for websites)",
	],
	[
		/^(code|code - insiders|visual studio code|cursor|windsurf|zed|zed-editor|devenv|idea64|pycharm64|webstorm64|rider64|clion64|goland64|phpstorm64|rubymine64|datagrip64|sublime_text|sublime text|xcode|android studio|bbedit|jetbrains-.*|intellij idea.*|pycharm.*|webstorm|rider|clion|goland|phpstorm|rubymine|datagrip)$/,
		"a code editor that can run commands",
	],
];

export const OWNER_KEPT_OUT = "an app the owner keeps bots out of";

const named = (name: string) =>
	name
		.trim()
		.toLowerCase()
		.replace(/\.(exe|app)$/, "");

export function keptOutApp(process: string, own: readonly string[] = []): string | undefined {
	const name = named(process);
	return (
		KEPT_OUT_APPS.find(([pattern]) => pattern.test(name))?.[1] ?? (own.includes(name) ? OWNER_KEPT_OUT : undefined)
	);
}

export function viewOnlyApp(process: string): string | undefined {
	const name = named(process);
	return VIEW_ONLY_APPS.find(([pattern]) => pattern.test(name))?.[1];
}

export function stopFor(names: readonly string[], own: readonly string[], look: boolean): string | undefined {
	for (const name of names) {
		const kept = keptOutApp(name, own);
		if (kept) return `${kept} (${name}) would get this step, and bots do not act there. Ask the owner to do it.`;
	}
	if (look) return undefined;
	for (const name of names) {
		const view = viewOnlyApp(name);
		if (view)
			return `${view} (${name}) would get this step, and bots only look at it, or scroll it, on the owner's screen. Ask the owner to do it.`;
	}
	return undefined;
}
