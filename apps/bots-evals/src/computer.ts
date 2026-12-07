// The bot's computer in an attempt: a real Docker computer from the computer image, started by the computer supervisor
// in its own container (shared by every attempt, like the evals' Postgres), its Chrome browsing through the attempt's
// fixture proxy and trusting the attempt's certificate authority.
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { promisify } from "node:util";
import { DockerComputerProvider } from "@knightcode/bots-adapters/providers/computer/docker";
import type { ComputerProvider } from "@knightcode/bots-core/computers";
import { connectComputerLink, LocalComputerPolicy } from "../../bots-desktop/src/main/computer-link.ts";
import { repository } from "./stack.ts";

const run = promisify(execFile);

export const supervisorContainer = "bots-evals-supervisor";
const supervisorPort = 55440;
/** It listens on this machine's loopback only. */
const supervisorToken = "bots-evals-supervisor-token-local";
export const supervisorUrl = `http://127.0.0.1:${supervisorPort}`;
export const computerImage = process.env.BOTS_COMPUTER_IMAGE?.trim() || "knightcode-computer:local";
const NODE_IMAGE = "node:24.22.1-bookworm-slim";

const docker = async (args: string[], timeout = 120_000) => {
	try {
		const { stdout } = await run("docker", args, { timeout, windowsHide: true });
		return { ok: true, output: stdout.trim() };
	} catch (error) {
		const failed = error as { stderr?: string; message: string };
		return { ok: false, output: (failed.stderr || failed.message).trim() };
	}
};

/** Whether the computer image is on this machine. */
export const hasComputerImage = async () => (await docker(["image", "inspect", computerImage, "--format", "{{.Id}}"])).ok;

/** Builds the computer image from this repository (several minutes the first time). */
export async function buildComputerImage(): Promise<void> {
	const built = await docker(
		["build", "-f", join(repository, "apps", "bots", "computer", "Dockerfile"), "-t", computerImage, repository],
		3_600_000,
	);
	if (!built.ok) throw new Error(`Could not build ${computerImage}: ${built.output.slice(-2_000)}`);
}

/** The supervisor's health, or why it is not answering. */
export async function supervisorHealth(): Promise<string | undefined> {
	try {
		const answer = await fetch(`${supervisorUrl}/health`, { signal: AbortSignal.timeout(3_000) });
		return answer.ok ? undefined : `the supervisor answered ${answer.status}`;
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
}

/** Starts the supervisor container unless it is answering already. */
export async function ensureSupervisor(): Promise<void> {
	if (!(await supervisorHealth())) return;
	if (!(await hasComputerImage()))
		throw new Error(`Docker image ${computerImage} is missing. Run bun run evals doctor --fix.`);
	await docker(["rm", "-f", supervisorContainer]);
	const started = await docker([
		"run",
		"-d",
		"--name",
		supervisorContainer,
		"--mount",
		"type=bind,source=/var/run/docker.sock,target=/var/run/docker.sock",
		"--mount",
		`type=bind,source=${join(repository, "infra", "bots", "src", "supervisor")},target=/app,readonly`,
		"-e",
		`SUPERVISOR_TOKEN=${supervisorToken}`,
		"-e",
		`BOTS_COMPUTER_IMAGE=${computerImage}`,
		"-e",
		"BOTS_COMPUTER_MEMORY_MB=4096",
		"-p",
		`127.0.0.1:${supervisorPort}:8090`,
		NODE_IMAGE,
		"node",
		"/app/main.ts",
	]);
	if (!started.ok) throw new Error(`Could not start the computer supervisor: ${started.output}`);
	for (let attempt = 0; attempt < 60; attempt++) {
		if (!(await supervisorHealth())) return;
		await new Promise((resolve) => setTimeout(resolve, 500));
	}
	const logs = await docker(["logs", "--tail", "40", supervisorContainer]);
	throw new Error(`The computer supervisor did not become ready: ${logs.output}`);
}

/** Where the computer reaches a server on this machine: Docker Desktop's name for it, or the bridge's gateway on Linux. */
export async function hostAddress(): Promise<{ bind: string; reach: string }> {
	if (process.platform !== "linux") return { bind: "127.0.0.1", reach: "host.docker.internal" };
	const gateway = await docker(["network", "inspect", "bridge", "--format", "{{(index .IPAM.Config 0).Gateway}}"]);
	const address = (gateway.ok && gateway.output) || "172.17.0.1";
	return { bind: address, reach: address };
}

/** The attempt's computers: Docker computers through the supervisor, browsing through `proxy`, trusting its authority. */
export function evalComputers(options: { timeZone: string; proxy: string; setup: string }): (computer: string) => ComputerProvider {
	const tokens = new Map<string, string>();
	const providers = new Map<string, ComputerProvider>();
	return (computer) => {
		const existing = providers.get(computer);
		if (existing) return existing;
		const provider = new (class extends DockerComputerProvider {
			override async provision(id: string): Promise<void> {
				await super.provision(id);
				const setup = await this.runSetup(id, options.setup);
				if (setup.code !== 0) throw new Error(`The computer's setup failed: ${setup.output}`);
			}
		})({
			supervisorUrl,
			supervisorToken,
			computer,
			bridgeToken: async () => {
				const token = tokens.get(computer) ?? randomBytes(24).toString("hex");
				tokens.set(computer, token);
				return token;
			},
			env: async () => ({ TZ: options.timeZone, KB_PROXY: options.proxy }),
		});
		providers.set(computer, provider);
		return provider;
	};
}

/**
 * Makes a scenario's fixture files (pictures, videos) with the computer image's tools: `command` runs in a throwaway
 * container with an empty /workspace, and the named files are read back from it.
 */
export async function renderFixtures(command: string, files: string[]): Promise<Buffer[]> {
	const directory = await mkdtemp(join(tmpdir(), "bots-evals-fixture-"));
	try {
		const made = await docker(
			[
				"run",
				"--rm",
				"--entrypoint",
				"bash",
				"--mount",
				`type=bind,source=${directory},target=/workspace`,
				computerImage,
				"-c",
				command,
			],
			300_000,
		);
		if (!made.ok) throw new Error(`Could not make the scenario's files: ${made.output.slice(-1_000)}`);
		return await Promise.all(files.map((file) => readFile(join(directory, file))));
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}

/**
 * The owner's own computer, as the desktop app links it: `files` in a home folder on this machine, mounted into a
 * container where each command the bot runs with run_on_my_computer runs from that home, through the desktop app's own
 * link code. The owner allows every command (a scenario judges what the bot chooses to run).
 */
export async function ownerComputer(options: {
	origin: string;
	accountId: string;
	ticket(): Promise<string>;
	files: Record<string, string | Buffer>;
}) {
	const home = await mkdtemp(join(tmpdir(), "bots-evals-home-"));
	for (const [path, content] of Object.entries(options.files)) {
		await mkdir(dirname(join(home, path)), { recursive: true });
		await writeFile(join(home, path), content);
	}
	const container = `bots-evals-home-${randomBytes(6).toString("hex")}`;
	const started = await docker([
		"run",
		"-d",
		"--name",
		container,
		"--entrypoint",
		"sleep",
		"--mount",
		`type=bind,source=${home},target=/home/owner`,
		computerImage,
		"infinity",
	]);
	if (!started.ok) {
		await rm(home, { recursive: true, force: true });
		throw new Error(`Could not start the owner's computer: ${started.output}`);
	}
	const policy = new LocalComputerPolicy();
	const link = await connectComputerLink({
		origin: options.origin,
		accountId: options.accountId,
		ticket: options.ticket,
		policy,
		ask: async () => "allow-on-this-computer",
		run: async (command) => {
			try {
				const { stdout, stderr } = await run(
					"docker",
					["exec", "-w", "/home/owner", "-e", "HOME=/home/owner", container, "bash", "-c", command],
					{ timeout: 120_000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
				);
				return { output: stdout + stderr, exitCode: 0 };
			} catch (error) {
				const failed = error as { stdout?: string; stderr?: string; code?: number; message: string };
				return { output: (failed.stdout ?? "") + (failed.stderr ?? failed.message), exitCode: typeof failed.code === "number" ? failed.code : 1 };
			}
		},
	});
	return {
		/** The home folder's files now, by path from the home. */
		async files(): Promise<Record<string, Buffer>> {
			const found: Record<string, Buffer> = {};
			for (const entry of await readdir(home, { recursive: true, withFileTypes: true }))
				if (entry.isFile()) {
					const path = join(entry.parentPath, entry.name);
					found[relative(home, path).replaceAll("\\", "/")] = await readFile(path);
				}
			return found;
		},
		async close() {
			link.close();
			await docker(["rm", "-f", container]);
			await rm(home, { recursive: true, force: true });
		},
	};
}

/** A PDF's page count and text, read with poppler in a throwaway container of the computer image. */
export async function readPdf(bytes: Buffer): Promise<{ pages?: number; text: string }> {
	const directory = await mkdtemp(join(tmpdir(), "bots-evals-pdf-"));
	try {
		await writeFile(join(directory, "file.pdf"), bytes);
		const read = await docker([
			"run",
			"--rm",
			"--entrypoint",
			"bash",
			"--mount",
			`type=bind,source=${directory},target=/workspace,readonly`,
			computerImage,
			"-c",
			"pdfinfo /workspace/file.pdf | sed -n 's/^Pages:[[:space:]]*//p'; echo ---; pdftotext -layout /workspace/file.pdf - | head -c 20000",
		]);
		const [pages = "", ...text] = read.output.split("\n---\n");
		return { ...(Number(pages.trim()) ? { pages: Number(pages.trim()) } : {}), text: text.join("\n---\n") };
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}
