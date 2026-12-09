// The speech services a bot can speak (and some can hear) with, each with the owner's own key: OpenAI, ElevenLabs,
// Deepgram, Cartesia, Gemini, Grok and Fish Audio. Each checks a key before it is kept, lists its voices, and turns
// words into audio; the page's own default, this computer's voice, needs none of them. Keys stay on the server.

export type SpeechProviderId = "openai" | "elevenlabs" | "deepgram" | "cartesia" | "gemini" | "grok" | "fish";
export const SPEECH_PROVIDERS: readonly SpeechProviderId[] = [
	"openai",
	"elevenlabs",
	"deepgram",
	"cartesia",
	"gemini",
	"grok",
	"fish",
];

export interface SpokenAudio {
	bytes: Uint8Array;
	mime: string;
}

export interface SpeechVoice {
	id: string;
	name: string;
}

export interface SpeechProvider {
	id: SpeechProviderId;
	name: string;
	/** Where the key is kept in the account's credentials (shared with the model provider of the same name). */
	credential: string;
	/** True, or why the key is refused, in words. */
	check(key: string): Promise<true | string>;
	voices(key: string): Promise<SpeechVoice[]>;
	speak(key: string, text: string, voice: string | undefined, speed: number | undefined): Promise<SpokenAudio>;
	/** The words of a clip, for the services that hear. */
	hear?(key: string, audio: Uint8Array, mime: string, language: string | undefined): Promise<string>;
}

/** Each service's address; `test` sends every one to a stand-in. */
export interface SpeechBases {
	test?: string;
}

const TIMEOUT = 60_000;
const CARTESIA_VERSION = "2026-08-14";

/** A cheap authenticated read: true when the key is genuine, else why not. */
async function verify(service: string, url: string, headers: Record<string, string>, accepts: number[] = []) {
	const response = await fetch(url, { headers, redirect: "error", signal: AbortSignal.timeout(20_000) }).catch(
		() => undefined,
	);
	if (!response) return `Couldn't reach ${service} to check that key. Try again in a moment.`;
	await response.body?.cancel();
	if (response.ok || accepts.includes(response.status)) return true as const;
	if (response.status === 401 || response.status === 403) return `${service} did not accept that key.`;
	if (response.status === 429) return `${service} is limiting this account right now. Try again in a moment.`;
	return `${service} answered ${response.status} when the key was checked.`;
}

function refusal(service: string, status: number): string {
	if (status === 401 || status === 403) return `${service} rejected the key.`;
	if (status === 402) return `The ${service} account needs credit to speak.`;
	if (status === 429) return `${service} is limiting speech right now. Try again in a moment.`;
	if (status === 400 || status === 404 || status === 422) return `${service} could not use that voice. Pick another.`;
	return `${service} could not speak (HTTP ${status}).`;
}

async function audioOf(service: string, response: Response, mime = "audio/mpeg"): Promise<SpokenAudio> {
	if (!response.ok) {
		await response.body?.cancel();
		throw new Error(refusal(service, response.status));
	}
	const bytes = new Uint8Array(await response.arrayBuffer());
	if (!bytes.byteLength) throw new Error(`${service} sent no audio.`);
	return { bytes, mime };
}

/** The most text Deepgram says in one request. */
const DEEPGRAM_MAX_CHARS = 2_000;

/** `text` in parts of at most `max` characters, each ending at a sentence (or else a space) where one is near. */
export function pieces(text: string, max: number): string[] {
	const out: string[] = [];
	let rest = text.trim();
	while (rest.length > max) {
		const head = rest.slice(0, max);
		const sentence = Math.max(
			head.lastIndexOf(". "),
			head.lastIndexOf("! "),
			head.lastIndexOf("? "),
			head.lastIndexOf("\n"),
		);
		const cut = sentence > max / 2 ? sentence + 1 : head.lastIndexOf(" ") > max / 2 ? head.lastIndexOf(" ") : max;
		out.push(rest.slice(0, cut).trim());
		rest = rest.slice(cut).trim();
	}
	if (rest) out.push(rest);
	return out;
}

async function textOf(service: string, response: Response, pick: (body: unknown) => unknown): Promise<string> {
	if (!response.ok) {
		await response.body?.cancel();
		throw new Error(
			response.status === 401 || response.status === 403
				? `${service} rejected the key.`
				: `${service} could not hear that (HTTP ${response.status}).`,
		);
	}
	const text = pick(await response.json().catch(() => null));
	return typeof text === "string" ? text.trim() : "";
}

const titled = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const language = (tag: string | undefined) => {
	const code = tag?.split("-")[0]?.toLowerCase();
	return code && /^[a-z]{2,3}$/.test(code) ? code : undefined;
};

/** OpenAI's voices; the first is the default. */
export const OPENAI_VOICES = [
	"marin",
	"cedar",
	"alloy",
	"ash",
	"ballad",
	"coral",
	"echo",
	"fable",
	"nova",
	"onyx",
	"sage",
	"shimmer",
	"verse",
] as const;

const DEEPGRAM_VOICES = [
	"thalia",
	"andromeda",
	"apollo",
	"arcas",
	"aries",
	"asteria",
	"athena",
	"atlas",
	"aurora",
	"callista",
	"cora",
	"cordelia",
	"delia",
	"draco",
	"electra",
	"harmonia",
	"helena",
	"hera",
	"hermes",
	"hyperion",
	"iris",
	"juno",
	"jupiter",
	"luna",
	"mars",
	"minerva",
	"neptune",
	"odysseus",
	"ophelia",
	"orion",
	"orpheus",
	"pandora",
	"phoebe",
	"pluto",
	"saturn",
	"selene",
	"theia",
	"vesta",
	"zeus",
];

const GEMINI_VOICES = [
	"Zephyr",
	"Puck",
	"Charon",
	"Kore",
	"Fenrir",
	"Leda",
	"Orus",
	"Aoede",
	"Callirrhoe",
	"Autonoe",
	"Enceladus",
	"Iapetus",
	"Umbriel",
	"Algieba",
	"Despina",
	"Erinome",
	"Algenib",
	"Rasalgethi",
	"Laomedeia",
	"Achernar",
	"Alnilam",
	"Schedar",
	"Gacrux",
	"Pulcherrima",
	"Achird",
	"Zubenelgenubi",
	"Vindemiatrix",
	"Sadachbia",
	"Sadaltager",
	"Sulafat",
];

/** Every speech service, its addresses from `bases`. */
export function speechProviders(bases: SpeechBases = {}): Record<SpeechProviderId, SpeechProvider> {
	const at = (real: string) => bases.test ?? real;
	const openai = at("https://api.openai.com/v1");
	const eleven = at("https://api.elevenlabs.io/v1");
	const deepgram = at("https://api.deepgram.com/v1");
	const cartesia = at("https://api.cartesia.ai");
	const gemini = at("https://generativelanguage.googleapis.com/v1beta");
	const grok = at("https://api.x.ai/v1");
	const fish = at("https://api.fish.audio");
	const cartesiaHeaders = (key: string) => ({ authorization: `Bearer ${key}`, "cartesia-version": CARTESIA_VERSION });
	return {
		openai: {
			id: "openai",
			name: "OpenAI",
			credential: "openai",
			check: (key) => verify("OpenAI", `${openai}/models`, { authorization: `Bearer ${key}` }),
			voices: async () => OPENAI_VOICES.map((id) => ({ id, name: titled(id) })),
			speak: async (key, text, voice, speed) =>
				audioOf(
					"OpenAI",
					await fetch(`${openai}/audio/speech`, {
						method: "POST",
						headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
						body: JSON.stringify({
							model: "gpt-4o-mini-tts",
							input: text,
							voice: OPENAI_VOICES.includes(voice as (typeof OPENAI_VOICES)[number]) ? voice : OPENAI_VOICES[0],
							response_format: "mp3",
							...(speed && speed >= 0.5 && speed <= 2 ? { speed } : {}),
						}),
						signal: AbortSignal.timeout(TIMEOUT),
					}),
				),
		},
		elevenlabs: {
			id: "elevenlabs",
			name: "ElevenLabs",
			credential: "elevenlabs",
			check: (key) => verify("ElevenLabs", `${eleven}/user`, { "xi-api-key": key }),
			voices: async (key) => {
				const response = await fetch(`${eleven}/voices`, {
					headers: { "xi-api-key": key },
					signal: AbortSignal.timeout(10_000),
				}).catch(() => undefined);
				if (!response?.ok) return [];
				const body = (await response.json().catch(() => ({}))) as { voices?: { voice_id?: string; name?: string }[] };
				return (body.voices ?? []).flatMap((item) =>
					item.voice_id && item.name ? [{ id: item.voice_id, name: item.name }] : [],
				);
			},
			speak: async (key, text, voice, speed) =>
				audioOf(
					"ElevenLabs",
					await fetch(
						`${eleven}/text-to-speech/${voice && /^[A-Za-z0-9]{6,64}$/.test(voice) ? voice : "JBFqnCBsd6RMkjVDRZzb"}?output_format=mp3_44100_128`,
						{
							method: "POST",
							headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
							body: JSON.stringify({
								text,
								model_id: "eleven_flash_v2_5",
								// ElevenLabs takes 0.7 to 1.2.
								...(speed ? { voice_settings: { speed: Math.min(1.2, Math.max(0.7, speed)) } } : {}),
							}),
							signal: AbortSignal.timeout(TIMEOUT),
						},
					),
				),
			hear: async (key, audio, mime, tag) => {
				const form = new FormData();
				form.append("file", new Blob([audio as BlobPart], { type: mime }), "audio.wav");
				form.append("model_id", "scribe_v1");
				form.append("tag_audio_events", "false");
				if (language(tag)) form.append("language_code", language(tag)!);
				return textOf(
					"ElevenLabs",
					await fetch(`${eleven}/speech-to-text`, {
						method: "POST",
						headers: { "xi-api-key": key },
						body: form,
						signal: AbortSignal.timeout(TIMEOUT),
					}),
					(body) => (body as { text?: unknown } | null)?.text,
				);
			},
		},
		deepgram: {
			id: "deepgram",
			name: "Deepgram",
			credential: "deepgram",
			// Deepgram answers 403 for a genuine key whose role cannot read its own details: only 401 is a wrong key.
			check: (key) => verify("Deepgram", `${deepgram}/auth/token`, { authorization: `Token ${key}` }, [403]),
			voices: async () => DEEPGRAM_VOICES.map((name) => ({ id: `aura-2-${name}-en`, name: titled(name) })),
			// Deepgram takes at most 2,000 characters a request: a longer text is said in parts, whose MP3s play as one.
			speak: async (key, text, voice) => {
				const model = voice && /^aura-(?:2-)?[a-z]+-[a-z]{2}$/.test(voice) ? voice : "aura-2-thalia-en";
				const parts: SpokenAudio[] = [];
				for (const piece of pieces(text, DEEPGRAM_MAX_CHARS))
					parts.push(
						await audioOf(
							"Deepgram",
							await fetch(`${deepgram}/speak?model=${encodeURIComponent(model)}`, {
								method: "POST",
								headers: { authorization: `Token ${key}`, "content-type": "application/json", accept: "audio/mpeg" },
								body: JSON.stringify({ text: piece }),
								signal: AbortSignal.timeout(TIMEOUT),
							}),
						),
					);
				if (parts.length === 1) return parts[0]!;
				const bytes = new Uint8Array(parts.reduce((size, part) => size + part.bytes.byteLength, 0));
				let at = 0;
				for (const part of parts) {
					bytes.set(part.bytes, at);
					at += part.bytes.byteLength;
				}
				return { bytes, mime: "audio/mpeg" };
			},
			hear: async (key, audio, mime, tag) => {
				const query = new URLSearchParams({ model: "nova-3", smart_format: "true", punctuate: "true" });
				if (language(tag)) query.set("language", language(tag)!);
				else query.set("detect_language", "true");
				return textOf(
					"Deepgram",
					await fetch(`${deepgram}/listen?${query}`, {
						method: "POST",
						headers: { authorization: `Token ${key}`, "content-type": mime },
						body: audio as BodyInit,
						signal: AbortSignal.timeout(TIMEOUT),
					}),
					(body) =>
						(body as { results?: { channels?: { alternatives?: { transcript?: unknown }[] }[] } } | null)?.results
							?.channels?.[0]?.alternatives?.[0]?.transcript,
				);
			},
		},
		cartesia: {
			id: "cartesia",
			name: "Cartesia",
			credential: "cartesia",
			check: (key) => verify("Cartesia", `${cartesia}/voices?limit=1`, cartesiaHeaders(key)),
			voices: async (key) => {
				const response = await fetch(`${cartesia}/voices?limit=100`, {
					headers: cartesiaHeaders(key),
					signal: AbortSignal.timeout(10_000),
				}).catch(() => undefined);
				if (!response?.ok) return [];
				const body = (await response.json().catch(() => ({}))) as { data?: { id?: string; name?: string }[] };
				return (body.data ?? []).flatMap((item) =>
					item.id && /^[0-9a-f-]{36}$/i.test(item.id) ? [{ id: item.id, name: item.name?.trim() || "Voice" }] : [],
				);
			},
			speak: async (key, text, voice) => {
				if (!voice || !/^[0-9a-f-]{36}$/i.test(voice)) throw new Error("Pick a Cartesia voice from the list.");
				return audioOf(
					"Cartesia",
					await fetch(`${cartesia}/tts/bytes`, {
						method: "POST",
						headers: { ...cartesiaHeaders(key), "content-type": "application/json" },
						body: JSON.stringify({
							model_id: "sonic-3.6",
							transcript: text,
							voice: { id: voice },
							output_format: { container: "mp3", sample_rate: 44_100, bit_rate: 64_000 },
						}),
						signal: AbortSignal.timeout(TIMEOUT),
					}),
				);
			},
			hear: async (key, audio, mime) => {
				const form = new FormData();
				form.append("file", new Blob([audio as BlobPart], { type: mime }), "speech.wav");
				form.append("model", "ink-whisper");
				return textOf(
					"Cartesia",
					await fetch(`${cartesia}/stt`, {
						method: "POST",
						headers: cartesiaHeaders(key),
						body: form,
						signal: AbortSignal.timeout(TIMEOUT),
					}),
					(body) => (body as { text?: unknown } | null)?.text,
				);
			},
		},
		gemini: {
			id: "gemini",
			name: "Gemini",
			credential: "google",
			check: (key) => verify("Gemini", `${gemini}/models?pageSize=1`, { "x-goog-api-key": key }),
			voices: async () => GEMINI_VOICES.map((id) => ({ id, name: id })),
			speak: async (key, text, voice) => {
				const response = await fetch(`${gemini}/interactions`, {
					method: "POST",
					headers: { "x-goog-api-key": key, "content-type": "application/json" },
					body: JSON.stringify({
						model: "gemini-3.8-flash-lite-tts",
						input: [{ type: "user_input", content: [{ type: "text", text }] }],
						response_format: { type: "audio" },
						generation_config: { speech_config: [{ voice: GEMINI_VOICES.includes(voice ?? "") ? voice : "Kore" }] },
					}),
					signal: AbortSignal.timeout(TIMEOUT),
				});
				if (!response.ok) {
					await response.body?.cancel();
					throw new Error(refusal("Gemini", response.status));
				}
				const body = (await response.json().catch(() => null)) as {
					steps?: { type?: string; content?: { type?: string; data?: string }[] }[];
				} | null;
				const data = (body?.steps ?? [])
					.filter((step) => step.type === "model_output")
					.flatMap((step) => step.content ?? [])
					.filter((part) => part.type === "audio")
					.at(-1)?.data;
				if (!data) throw new Error("Gemini sent no audio.");
				return { bytes: Uint8Array.from(atob(data), (char) => char.charCodeAt(0)), mime: "audio/wav" };
			},
		},
		grok: {
			id: "grok",
			name: "Grok",
			credential: "xai",
			check: (key) => verify("xAI", `${grok}/tts/voices`, { authorization: `Bearer ${key}` }),
			voices: async (key) => {
				const response = await fetch(`${grok}/tts/voices`, {
					headers: { authorization: `Bearer ${key}` },
					signal: AbortSignal.timeout(10_000),
				}).catch(() => undefined);
				if (!response?.ok) return [];
				const body = (await response.json().catch(() => ({}))) as { voices?: { voice_id?: string; name?: string }[] };
				return (body.voices ?? []).flatMap((item) =>
					item.voice_id && item.name ? [{ id: item.voice_id, name: item.name }] : [],
				);
			},
			speak: async (key, text, voice) =>
				audioOf(
					"Grok",
					await fetch(`${grok}/tts`, {
						method: "POST",
						headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "audio/mpeg" },
						body: JSON.stringify({
							text,
							...(voice ? { voice_id: voice } : {}),
							language: "auto",
							output_format: { codec: "mp3" },
						}),
						signal: AbortSignal.timeout(TIMEOUT),
					}),
				),
		},
		fish: {
			id: "fish",
			name: "Fish Audio",
			credential: "fish-audio",
			check: (key) => verify("Fish Audio", `${fish}/model?page_size=1&self=true`, { authorization: `Bearer ${key}` }),
			voices: async (key) => {
				const response = await fetch(`${fish}/model?page_size=40&sort_by=task_count`, {
					headers: { authorization: `Bearer ${key}` },
					signal: AbortSignal.timeout(10_000),
				}).catch(() => undefined);
				if (!response?.ok) return [];
				const body = (await response.json().catch(() => ({}))) as {
					items?: { _id?: string; title?: string; type?: string; state?: string }[];
				};
				// Only trained speech models can speak.
				return (body.items ?? []).flatMap((item) =>
					item._id && item.type === "tts" && item.state === "trained"
						? [{ id: item._id, name: item.title?.trim() || "Voice" }]
						: [],
				);
			},
			speak: async (key, text, voice) => {
				if (!voice) throw new Error("Pick a Fish Audio voice from the list.");
				return audioOf(
					"Fish Audio",
					await fetch(`${fish}/v1/tts`, {
						method: "POST",
						headers: {
							authorization: `Bearer ${key}`,
							"content-type": "application/json",
							accept: "audio/mpeg",
							model: "s2.1-pro",
						},
						body: JSON.stringify({
							text,
							reference_id: voice,
							format: "mp3",
							sample_rate: 44_100,
							mp3_bitrate: 64,
							latency: "normal",
						}),
						signal: AbortSignal.timeout(TIMEOUT),
					}),
				);
			},
			hear: async (key, audio, mime) => {
				const form = new FormData();
				form.append("audio", new Blob([audio as BlobPart], { type: mime }), "speech.wav");
				form.append("ignore_timestamps", "true");
				return textOf(
					"Fish Audio",
					await fetch(`${fish}/v1/asr`, {
						method: "POST",
						headers: { authorization: `Bearer ${key}`, model: "transcribe-1-pro" },
						body: form,
						signal: AbortSignal.timeout(TIMEOUT),
					}),
					(body) => (body as { text?: unknown } | null)?.text,
				);
			},
		},
	};
}
