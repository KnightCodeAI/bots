import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { createInterface } from "node:readline";
import type { Element, Modifier, ScreenDriver } from "./screen.ts";

const HELPER = `$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Windows.Forms, UIAutomationClient, UIAutomationTypes
Add-Type -Namespace KC -Name U -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
[DllImport("user32.dll")] public static extern void mouse_event(int flags, int dx, int dy, int data, int extra);
[StructLayout(LayoutKind.Sequential)] public struct P { public int X; public int Y; }
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(P p);
[DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint flags);
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string title);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder name, int size);
'@
[void][KC.U]::SetProcessDPIAware()
function NameOf($h) { $id = [uint32]0; [void][KC.U]::GetWindowThreadProcessId($h, [ref]$id); try { (Get-Process -Id $id -ErrorAction Stop).ProcessName } catch { $null } }
function AppOf($h) {
	$names = @(NameOf $h)
	$class = New-Object System.Text.StringBuilder 256
	[void][KC.U]::GetClassName($h, $class, 256)
	if ($names[0] -eq 'ApplicationFrameHost') { $core = [KC.U]::FindWindowEx($h, [IntPtr]::Zero, 'Windows.UI.Core.CoreWindow', [NullString]::Value); if ($core -ne [IntPtr]::Zero) { $names += NameOf $core } }
	if ($names[0] -eq 'explorer' -and $class.ToString() -eq '#32770') { $names += 'explorer dialog' }
	,@($names | Where-Object { $_ })
}
function Tree {
	$root = [System.Windows.Automation.AutomationElement]::FromHandle([KC.U]::GetForegroundWindow())
	$walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
	$queue = New-Object System.Collections.Queue
	$queue.Enqueue($root)
	$found = New-Object System.Collections.ArrayList
	$seen = 0
	$until = (Get-Date).AddSeconds(3)
	while ($queue.Count -gt 0 -and $seen -lt 800 -and (Get-Date) -lt $until) {
		$e = $queue.Dequeue(); $seen++
		$c = $walker.GetFirstChild($e)
		while ($null -ne $c) { $queue.Enqueue($c); $c = $walker.GetNextSibling($c) }
		$i = $e.Current
		if ($i.IsOffscreen -or -not $i.Name) { continue }
		$r = $i.BoundingRectangle
		if ($r.IsEmpty) { continue }
		[void]$found.Add(@($i.ControlType.ProgrammaticName, $i.Name, [int]$r.X, [int]$r.Y, [int]$r.Width, [int]$r.Height))
	}
	,$found.ToArray()
}
$out = [Console]::Out
while ($null -ne ($line = [Console]::In.ReadLine())) {
	try {
		$r = $line | ConvertFrom-Json
		$answer = @{}
		switch ($r.op) {
			'front' { $answer.names = AppOf ([KC.U]::GetForegroundWindow()) }
			'at' { $p = New-Object 'KC.U+P'; $p.X = [int]$r.x; $p.Y = [int]$r.y; $answer.names = AppOf ([KC.U]::GetAncestor([KC.U]::WindowFromPoint($p), 2)) }
			'click' {
				[void][KC.U]::SetCursorPos([int]$r.x, [int]$r.y)
				for ($n = 0; $n -lt $r.times; $n++) { [KC.U]::mouse_event($r.down, 0, 0, 0, 0); [KC.U]::mouse_event($r.up, 0, 0, 0, 0) }
			}
			'keys' { [System.Windows.Forms.SendKeys]::SendWait([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($r.keys))) }
			'scroll' { [void][KC.U]::SetCursorPos([int]$r.x, [int]$r.y); [KC.U]::mouse_event(0x0800, 0, 0, [int]$r.amount * 120, 0) }
			'tree' { $answer.tree = Tree }
		}
		$answer.ok = $true
		$out.WriteLine(($answer | ConvertTo-Json -Compress -Depth 5))
	} catch {
		$out.WriteLine((@{ ok = $false; error = "$_" } | ConvertTo-Json -Compress))
	}
	$out.Flush()
}`;

const KEYS: Record<string, string> = {
	enter: "{ENTER}",
	tab: "{TAB}",
	escape: "{ESC}",
	backspace: "{BACKSPACE}",
	delete: "{DEL}",
	up: "{UP}",
	down: "{DOWN}",
	left: "{LEFT}",
	right: "{RIGHT}",
	home: "{HOME}",
	end: "{END}",
	pageup: "{PGUP}",
	pagedown: "{PGDN}",
	space: " ",
};
const MODIFIERS: Partial<Record<Modifier, string>> = { ctrl: "^", shift: "+", alt: "%" };

export const sendKeysText = (text: string) =>
	text.replace(/[+^%~(){}[\]]/g, (char) => `{${char}}`).replace(/\r?\n/g, "{ENTER}");

export function sendKeysKey(key: string, modifiers: readonly Modifier[]): string {
	const code = KEYS[key] ?? (/^f\d+$/.test(key) ? `{${key.toUpperCase()}}` : key);
	const held = modifiers.map((modifier) => MODIFIERS[modifier] ?? "").join("");
	return held ? `${held}(${code})` : code;
}

const CALL_TIMEOUT_MS = 60_000;

type Answer = { ok: true; names?: string[]; tree?: [string, string, number, number, number, number][] };

const powershellHelper = () =>
	spawn(
		"powershell.exe",
		[
			"-NoProfile",
			"-NonInteractive",
			"-ExecutionPolicy",
			"Bypass",
			"-EncodedCommand",
			Buffer.from(HELPER, "utf16le").toString("base64"),
		],
		{ windowsHide: true, stdio: ["pipe", "pipe", "pipe"] },
	);

export function windowsDriver(helper: () => ChildProcessWithoutNullStreams = powershellHelper): ScreenDriver {
	const child = helper();
	let stderr = "";
	child.stderr.on("data", (chunk: Buffer) => void (stderr = (stderr + chunk.toString()).slice(-2_000)));
	const waiting: ((line: string | Error) => void)[] = [];
	let stopped: Error | undefined;
	createInterface({ input: child.stdout }).on("line", (line) => waiting.shift()?.(line));
	const ended = (error: Error) => {
		stopped ??= error;
		for (const settle of waiting.splice(0)) settle(stopped);
	};
	child.on("error", ended);
	child.stdin.on("error", ended);
	child.on("exit", () => ended(new Error(`The screen helper stopped. ${stderr.trim()}`.trim())));
	const call = (request: Record<string, unknown>) =>
		new Promise<Answer>((resolve, reject) => {
			if (stopped) return reject(stopped);
			const timer = setTimeout(() => {
				ended(new Error("The screen helper did not answer in time."));
				child.kill();
			}, CALL_TIMEOUT_MS);
			waiting.push((line) => {
				clearTimeout(timer);
				if (line instanceof Error) return reject(line);
				const answer = JSON.parse(line) as Answer | { ok: false; error: string };
				if (answer.ok) resolve(answer);
				else reject(new Error(answer.error));
			});
			child.stdin.write(`${JSON.stringify(request)}
`);
		});
	const keys = (text: string) => call({ op: "keys", keys: Buffer.from(text).toString("base64") }).then(() => undefined);
	return {
		front: async () => (await call({ op: "front" })).names ?? [],
		at: async (x, y) => (await call({ op: "at", x, y })).names ?? [],
		click: async (x, y, right, double) =>
			void (await call({
				op: "click",
				x,
				y,
				times: double ? 2 : 1,
				down: right ? 0x08 : 0x02,
				up: right ? 0x10 : 0x04,
			})),
		type: (text) => keys(sendKeysText(text)),
		key: (key, modifiers) => keys(sendKeysKey(key, modifiers)),
		scroll: async (x, y, amount) => void (await call({ op: "scroll", x, y, amount })),
		tree: async () =>
			((await call({ op: "tree" })).tree ?? []).map(
				([role, name, x, y, w, h]): Element => ({ role, name, x, y, w, h }),
			),
		close: () => {
			child.stdin.end();
			setTimeout(() => child.kill(), 2_000).unref();
		},
	};
}
