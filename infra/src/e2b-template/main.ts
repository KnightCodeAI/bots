import { buildE2BTemplate, computerImageFor, DEFAULT_E2B_TEMPLATE } from "@heygofer/adapters/providers/computer/e2b";

const value = (name: string) => process.env[name]?.trim() || undefined;
const name = value("E2B_TEMPLATE") ?? DEFAULT_E2B_TEMPLATE;
const given = process.argv[2]?.trim();

if (given === "--print") {
	console.info(`${name} ${computerImageFor(value("BOTS_VERSION"))}`);
	process.exit(0);
}
const apiKey = value("E2B_API_KEY");
if (!apiKey) {
	console.error("Set E2B_API_KEY (from https://e2b.dev/dashboard) first.");
	process.exit(1);
}
const image = given || computerImageFor(value("BOTS_VERSION"));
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
