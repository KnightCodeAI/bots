import { buildE2BTemplate, computerImageFor, managedTemplateName } from "@heygofer/adapters/providers/computer/e2b";

const value = (name: string) => process.env[name]?.trim() || undefined;
const apiKey = value("E2B_API_KEY");
if (!apiKey) {
	console.error("Set E2B_API_KEY (from https://e2b.dev/dashboard) first.");
	process.exit(1);
}
const name = value("E2B_TEMPLATE") ?? managedTemplateName(value("BOTS_VERSION"));
const image = process.argv[2]?.trim() || computerImageFor(value("BOTS_VERSION"));
await buildE2BTemplate({
	apiKey,
	name,
	image,
	cpus: 2,
	memoryMb: 4096,
	...(value("E2B_API_URL") ? { apiUrl: value("E2B_API_URL")! } : {}),
	log: (line) => console.info(line),
});
console.info(`The E2B template ${name} is ready, built from ${image}.`);
