import { BRIDGE_PORT } from "../../../computers/bridged.ts";

export const DEFAULT_E2B_TEMPLATE = "knightcode-computer";
export const COMPUTER_IMAGE = "ghcr.io/knightcodeai/bots-computer";

export interface TemplateBuild {
	apiKey: string;
	name: string;
	image: string;
	cpus: number;
	memoryMb: number;
	apiUrl?: string;
	pollMs?: number;
	timeoutMs?: number;
	log?(line: string): void;
}

type BuildStatus = {
	status: string;
	reason?: { message?: string };
	logEntries?: { message: string }[];
};

export function computerImageFor(version: string | undefined): string {
	const tag = version?.trim();
	return `${COMPUTER_IMAGE}:${tag && tag !== "dev" ? tag : "latest"}`;
}

export async function buildE2BTemplate(build: TemplateBuild): Promise<{ templateId: string; buildId: string }> {
	const base = build.apiUrl ?? "https://api.e2b.app";
	const log = build.log ?? (() => {});
	const call = async <T>(path: string, init: RequestInit = {}): Promise<T | undefined> => {
		const response = await fetch(`${base}${path}`, {
			...init,
			headers: { "x-api-key": build.apiKey, ...(init.body ? { "content-type": "application/json" } : {}) },
		});
		if (!response.ok)
			throw new Error(
				`E2B refused ${init.method ?? "GET"} ${path} (${response.status}): ${(await response.text()).slice(0, 300)}`,
			);
		const text = await response.text();
		return text ? (JSON.parse(text) as T) : undefined;
	};
	const created = await call<{ templateID: string; buildID: string }>("/v3/templates", {
		method: "POST",
		body: JSON.stringify({ name: build.name, cpuCount: build.cpus, memoryMB: build.memoryMb }),
	});
	if (!created) throw new Error("E2B answered the new template with no id");
	const { templateID, buildID } = created;
	log(`Building E2B template ${build.name} (${templateID}) from ${build.image}.`);
	await call(`/v2/templates/${templateID}/builds/${buildID}`, {
		method: "POST",
		body: JSON.stringify({
			fromImage: build.image,
			steps: [
				{ type: "USER", args: ["root"], force: false },
				{ type: "WORKDIR", args: ["/"], force: false },
			],
			startCmd: "/usr/bin/tini -s -- bun /opt/computer/bridge/server.ts",
			readyCmd: `curl -fsS http://127.0.0.1:${BRIDGE_PORT}/health`,
			force: false,
		}),
	});
	const deadline = Date.now() + (build.timeoutMs ?? 45 * 60_000);
	let offset = 0;
	for (;;) {
		const status = await call<BuildStatus>(`/templates/${templateID}/builds/${buildID}/status?logsOffset=${offset}`);
		for (const entry of status?.logEntries ?? []) log(entry.message);
		offset += status?.logEntries?.length ?? 0;
		if (status?.status === "ready") return { templateId: templateID, buildId: buildID };
		if (status?.status === "error")
			throw new Error(`The E2B template did not build: ${status.reason?.message ?? "no reason given"}`);
		if (Date.now() > deadline)
			throw new Error(`The E2B template is still building after the time allowed (${buildID})`);
		await new Promise((resolve) => setTimeout(resolve, build.pollMs ?? 5_000));
	}
}
