// iMessage voice notes (Opus in Apple's CAF file) repackaged for speech to text: the same packets in an Ogg file, with
// the right header, timing and checksums; plain PCM as WAV with its byte order turned; other codecs named.
import { describe, expect, it } from "vitest";
import { fromCaf, isCaf, opusSamples } from "../src/voice/caf.ts";

const be = (n: number, bytes: number) => {
	const out = new Uint8Array(bytes);
	for (let i = bytes - 1; i >= 0; i--) {
		out[i] = n & 0xff;
		n = Math.floor(n / 256);
	}
	return out;
};
const varInt = (n: number) => {
	const out = [n & 0x7f];
	for (n = Math.floor(n / 128); n > 0; n = Math.floor(n / 128)) out.unshift((n & 0x7f) | 0x80);
	return out;
};
const chunk = (type: string, body: Uint8Array) =>
	Uint8Array.from([...new TextEncoder().encode(type), ...be(0, 4), ...be(body.length, 4), ...body]);
const describeAudio = (
	rate: number,
	format: string,
	fields: { flags?: number; bytes?: number; frames?: number; bits?: number },
) => {
	const desc = new Uint8Array(32);
	const view = new DataView(desc.buffer);
	view.setFloat64(0, rate);
	desc.set(new TextEncoder().encode(format), 8);
	view.setUint32(12, fields.flags ?? 0);
	view.setUint32(16, fields.bytes ?? 0);
	view.setUint32(20, fields.frames ?? 0);
	view.setUint32(24, 1);
	view.setUint32(28, fields.bits ?? 0);
	return chunk("desc", desc);
};
const caf = (...parts: Uint8Array[]) =>
	Uint8Array.from([...new TextEncoder().encode("caff"), 0, 1, 0, 0, ...parts.flatMap((part) => [...part])]);

/** An Ogg file's pages: each one's flags, granule, packets and whether its checksum holds. */
function pages(ogg: Uint8Array) {
	const found: { flags: number; granule: number; packets: Uint8Array[]; crcOk: boolean }[] = [];
	const table = new Uint32Array(256).map((_, i) => {
		let r = i << 24;
		for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
		return r >>> 0;
	});
	for (let at = 0; at < ogg.length;) {
		const view = new DataView(ogg.buffer, ogg.byteOffset + at);
		const count = ogg[at + 26]!;
		const lacing = ogg.subarray(at + 27, at + 27 + count);
		const size = lacing.reduce((sum, value) => sum + value, 0);
		const whole = ogg.slice(at, at + 27 + count + size);
		const stated = new DataView(whole.buffer).getUint32(22, true);
		whole.fill(0, 22, 26);
		let crc = 0;
		for (const byte of whole) crc = ((crc << 8) ^ table[((crc >>> 24) ^ byte) & 0xff]!) >>> 0;
		const packets: Uint8Array[] = [];
		let body = at + 27 + count;
		let partial: number[] = [];
		for (const value of lacing) {
			partial.push(...ogg.subarray(body, body + value));
			body += value;
			if (value < 255) {
				packets.push(Uint8Array.from(partial));
				partial = [];
			}
		}
		found.push({ flags: ogg[at + 5]!, granule: view.getUint32(6, true), packets, crcOk: crc === stated });
		at = body;
	}
	return found;
}

describe("CAF voice notes", () => {
	it("puts Opus packets in an Ogg file: the same packets, timed at 48 kHz, with valid checksums", () => {
		// 20 ms hybrid frames (TOC 0x78: 960 samples each), one long enough to need two lacing values.
		const packets = Array.from({ length: 300 }, (_, i) =>
			Uint8Array.from([0x78, ...Array(i === 7 ? 300 : 40 + (i % 9)).fill(i % 256)]),
		);
		const file = caf(
			describeAudio(24_000, "opus", { frames: 480 }),
			chunk(
				"pakt",
				Uint8Array.from([
					...be(packets.length, 8),
					...be(packets.length * 480, 8),
					...be(120, 4),
					...be(0, 4),
					...packets.flatMap((p) => varInt(p.length)),
				]),
			),
			chunk("data", Uint8Array.from([0, 0, 0, 0, ...packets.flatMap((p) => [...p])])),
		);
		expect(isCaf(file)).toBe(true);
		const out = fromCaf(file);
		expect(out).toMatchObject({ mime: "audio/ogg", extension: "ogg" });
		const found = pages(out.bytes);
		expect(found.every((page) => page.crcOk)).toBe(true);
		expect(found[0]!.flags).toBe(0x02);
		expect(found.at(-1)!.flags).toBe(0x04);
		// OpusHead: one channel, 120 frames at 24 kHz primed (240 at 48 kHz), 24 kHz input.
		const head = new DataView(found[0]!.packets[0]!.buffer);
		expect(new TextDecoder().decode(found[0]!.packets[0]!.subarray(0, 8))).toBe("OpusHead");
		expect([found[0]!.packets[0]![9], head.getUint16(10, true), head.getUint32(12, true)]).toEqual([1, 240, 24_000]);
		expect(new TextDecoder().decode(found[1]!.packets[0]!.subarray(0, 8))).toBe("OpusTags");
		const audio = found.slice(2).flatMap((page) => page.packets);
		expect(audio).toEqual(packets);
		expect(found.at(-1)!.granule).toBe(packets.length * 960);
	});

	it("knows each Opus packet's length from its first byte", () => {
		expect(opusSamples(Uint8Array.of(0x78))).toBe(960); // hybrid, 20 ms
		expect(opusSamples(Uint8Array.of(0x08))).toBe(960); // SILK, 20 ms
		expect(opusSamples(Uint8Array.of(0xf8 | 1))).toBe(1_920); // CELT 20 ms, two frames
		expect(opusSamples(Uint8Array.of(0xe3, 3))).toBe(360); // CELT 2.5 ms, three frames
	});

	it("turns big-endian PCM into a WAV file, and names a codec it cannot read", () => {
		const samples = Uint8Array.of(0x12, 0x34, 0xab, 0xcd);
		const out = fromCaf(
			caf(
				describeAudio(16_000, "lpcm", { bytes: 2, frames: 1, bits: 16 }),
				chunk("data", Uint8Array.from([0, 0, 0, 0, ...samples])),
			),
		);
		expect(out).toMatchObject({ mime: "audio/wav", extension: "wav" });
		expect(new TextDecoder().decode(out.bytes.subarray(0, 4))).toBe("RIFF");
		expect([...out.bytes.subarray(44)]).toEqual([0x34, 0x12, 0xcd, 0xab]);
		expect(() => fromCaf(caf(describeAudio(44_100, "aac ", {}), chunk("data", Uint8Array.of(0, 0, 0, 0, 1))))).toThrow(
			/cannot be read \(aac\)/,
		);
		expect(isCaf(Uint8Array.from([0x4f, 0x67, 0x67, 0x53, 0, 0, 0, 0]))).toBe(false);
	});
});
