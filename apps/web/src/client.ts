import {
	type ApiClient,
	createApiClient,
	createFakeBackend,
	defaultSeed,
	type FakeSeed,
	realtimeClock,
	seedFrom,
	type WebSocketLike,
} from "@bots/protocol";
import { TEMPLATES } from "@bots/protocol/templates";
import { viewParam } from "@bots/ui";

export interface Client {
	api: ApiClient;
	connect: () => WebSocketLike;
}

export async function createClient(): Promise<Client> {
	if (import.meta.env.VITE_FAKE !== "1")
		return {
			api: createApiClient((input, init) => fetch(input, { ...init, credentials: "same-origin" }), location.origin),
			connect: () => new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/socket`) as unknown as WebSocketLike,
		};
	const seed = await chooseSeed();
	if (seed.templates.length === 0) seed.templates = TEMPLATES;
	const fake = createFakeBackend(seed, { clock: realtimeClock() });
	return { api: createApiClient(fake.fetch, location.origin), connect: () => fake.connect() };
}

async function chooseSeed(): Promise<FakeSeed> {
	const name = viewParam("seed");
	if (!name || !/^[a-z][a-z-]*$/.test(name)) return defaultSeed();
	const response = await fetch(`/__seed/${name}.json`);
	if (!response.ok) throw new Error("the reference seed is not available");
	return seedFrom((await response.json()) as Partial<FakeSeed>);
}
