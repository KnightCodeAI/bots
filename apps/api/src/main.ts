import { registerSignInFlows } from "@heygofer/adapters";
import { composeApi } from "./composition.ts";
import { startApi } from "./server.ts";

registerSignInFlows();
const composition = await composeApi(process.env);
const api = await startApi(composition);
console.info(`bots-api listening on :${api.port}`);

let stopping = false;
async function shutdown(signal: string): Promise<void> {
	if (stopping) return;
	stopping = true;
	console.info(`bots-api: ${signal}, draining`);
	await api.stop();
	await composition.close();
	process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
