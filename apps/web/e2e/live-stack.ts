import globalSetup from "./global-setup.ts";

process.env.BOTS_DEV_MODEL_VISION = "1";

const stop = await globalSetup();
console.log(
	JSON.stringify(
		{
			api: process.env.E2E_WORKER_URL,
			models: process.env.BOTS_FAKE_MODEL_URL,
			composio: process.env.E2E_COMPOSIO_URL,
			mcp: process.env.E2E_MCP_URL,
			log: process.env.E2E_DEV_LOG,
			mail: process.env.E2E_MAIL_LOG,
		},
		null,
		1,
	),
);
console.log("[live] ready");
const quit = async () => {
	await stop();
	process.exit(0);
};
process.on("SIGINT", quit);
process.on("SIGTERM", quit);
await new Promise(() => undefined);
