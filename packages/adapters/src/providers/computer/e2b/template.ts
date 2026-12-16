import { BRIDGE_PORT } from "../../../computers/bridged.ts";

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

export interface ManagedTemplate {
	apiKey: string;
	name: string;
	image: string;
	apiUrl?: string;
}

type ListedTemplate = { names?: string[]; aliases?: string[]; buildStatus?: string };

const imageTag = (version: string | undefined) => {
	const tag = version?.trim();
	return tag && tag !== "dev" ? tag : "latest";
};

export function computerImageFor(version: string | undefined): string {
	return `${COMPUTER_IMAGE}:${imageTag(version)}`;
}

export function managedTemplateName(version: string | undefined): string {
	const slug = imageTag(version)
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return `heygofer-computer-${slug}`.slice(0, 128);
}

async function e2bCall<T>(base: string, apiKey: string, path: string, init: RequestInit = {}): Promise<T | undefined> {
	const response = await fetch(`${base}${path}`, {
		...init,
		headers: { "x-api-key": apiKey, ...(init.body ? { "content-type": "application/json" } : {}) },
	});
	if (!response.ok)
		throw Object.assign(
			new Error(
				`E2B refused ${init.method ?? "GET"} ${path} (${response.status}): ${(await response.text()).slice(0, 300)}`,
			),
			{ status: response.status },
		);
	const text = await response.text();
	return text ? (JSON.parse(text) as T) : undefined;
}

export async function ensureE2BTemplate(
	template: ManagedTemplate & Pick<TemplateBuild, "pollMs" | "timeoutMs" | "log">,
): Promise<"ready" | "building" | "built"> {
	const base = template.apiUrl ?? "https://api.e2b.app";
	const listed = (await e2bCall<ListedTemplate[]>(base, template.apiKey, "/templates")) ?? [];
	const found = listed.find((entry) =>
		[...(entry.names ?? []), ...(entry.aliases ?? [])].some(
			(name) => name === template.name || name.endsWith(`/${template.name}`),
		),
	);
	if (found?.buildStatus === "ready") return "ready";
	if (found?.buildStatus === "building" || found?.buildStatus === "waiting") return "building";
	await buildE2BTemplate({ ...template, cpus: 2, memoryMb: 4096 });
	return "built";
}

export async function buildE2BTemplate(build: TemplateBuild): Promise<{ templateId: string; buildId: string }> {
	const base = build.apiUrl ?? "https://api.e2b.app";
	const log = build.log ?? (() => {});
	const call = <T>(path: string, init: RequestInit = {}) => e2bCall<T>(base, build.apiKey, path, init);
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
	let failures = 0;
	for (;;) {
		let status: BuildStatus | undefined;
		try {
			status = await call<BuildStatus>(`/templates/${templateID}/builds/${buildID}/status?logsOffset=${offset}`);
			failures = 0;
		} catch (error) {
			const code = (error as { status?: number }).status;
			if ((code !== undefined && code < 500 && code !== 429) || ++failures > 5) throw error;
			log(`Checking the E2B build failed (${error instanceof Error ? error.message : String(error)}); trying again.`);
		}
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
