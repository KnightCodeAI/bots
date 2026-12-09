// Apple's Core Audio Format (CAF), as iMessage voice notes come: Opus in a CAF file, which speech-to-text services do
// not take. The same Opus packets are put in an Ogg file instead (nothing is decoded or encoded again), and plain PCM
// becomes a WAV file. Any other codec in a CAF file (AAC, for one) is named, unread.

/** Whether these bytes are a CAF file ("caff" first). */
export function isCaf(bytes: Uint8Array): boolean {
	return bytes.length >= 8 && bytes[0] === 0x63 && bytes[1] === 0x61 && bytes[2] === 0x66 && bytes[3] === 0x66;
}

interface Description {
	sampleRate: number;
	format: string;
	flags: number;
	bytesPerPacket: number;
	framesPerPacket: number;
	channels: number;
	bitsPerChannel: number;
}

interface Chunks {
	desc?: Description;
	/** The packet table: each packet's size in bytes (where they vary), and the frames primed at the start. */
	sizes?: number[];
	priming: number;
	data?: Uint8Array;
}

const text = (bytes: Uint8Array, at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));

/** CAF's variable-length integers: 7 bits a byte, high bit set on all but the last. */
function varInt(bytes: Uint8Array, at: number): [number, number] {
	let value = 0;
	for (let i = at; i < bytes.length; i++) {
		value = value * 128 + (bytes[i]! & 0x7f);
		if ((bytes[i]! & 0x80) === 0) return [value, i + 1];
	}
	throw new Error("the voice note's packet table is cut short");
}

function chunks(bytes: Uint8Array): Chunks {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const found: Chunks = { priming: 0 };
	let at = 8;
	while (at + 12 <= bytes.length) {
		const type = text(bytes, at);
		const high = view.getInt32(at + 4);
		const size = high === -1 ? bytes.length - at - 12 : high * 2 ** 32 + view.getUint32(at + 8);
		const body = at + 12;
		const end = Math.min(bytes.length, body + size);
		if (type === "desc")
			found.desc = {
				sampleRate: view.getFloat64(body),
				format: text(bytes, body + 8),
				flags: view.getUint32(body + 12),
				bytesPerPacket: view.getUint32(body + 16),
				framesPerPacket: view.getUint32(body + 20),
				channels: view.getUint32(body + 24),
				bitsPerChannel: view.getUint32(body + 28),
			};
		else if (type === "data") found.data = bytes.subarray(body + 4, end);
		else if (type === "pakt") {
			const packets = view.getUint32(body + 4);
			found.priming = view.getInt32(body + 16);
			if (found.desc?.bytesPerPacket === 0) {
				const sizes: number[] = [];
				let next = body + 24;
				for (let i = 0; i < packets; i++) {
					const [packetSize, after] = varInt(bytes, next);
					sizes.push(packetSize);
					next = after;
					if (found.desc.framesPerPacket === 0) next = varInt(bytes, next)[1];
				}
				found.sizes = sizes;
			}
		}
		if (high === -1) break;
		at = body + size;
	}
	return found;
}

/** An Opus packet's length in 48 kHz samples, from its first byte (RFC 6716, 3.1). */
export function opusSamples(packet: Uint8Array): number {
	if (packet.length === 0) return 0;
	const config = packet[0]! >> 3;
	const tenths =
		config < 12
			? [100, 200, 400, 600][config % 4]!
			: config < 16
				? [100, 200][config % 2]!
				: [25, 50, 100, 200][config % 4]!;
	const code = packet[0]! & 3;
	const frames = code === 0 ? 1 : code === 3 ? (packet[1] ?? 0) & 0x3f : 2;
	return (frames * tenths * 48) / 10;
}

const CRC = (() => {
	const table = new Uint32Array(256);
	for (let i = 0; i < 256; i++) {
		let r = i << 24;
		for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
		table[i] = r >>> 0;
	}
	return table;
})();

function crc(bytes: Uint8Array): number {
	let value = 0;
	for (const byte of bytes) value = ((value << 8) ^ CRC[((value >>> 24) ^ byte) & 0xff]!) >>> 0;
	return value;
}

/** One Ogg page holding whole packets. */
function page(packets: Uint8Array[], granule: number, sequence: number, flags: number): Uint8Array {
	const lacing: number[] = [];
	for (const packet of packets) {
		for (let left = packet.length; ; left -= 255) {
			lacing.push(Math.min(255, left));
			if (left < 255) break;
		}
	}
	const size = packets.reduce((sum, packet) => sum + packet.length, 0);
	const out = new Uint8Array(27 + lacing.length + size);
	const view = new DataView(out.buffer);
	out.set([0x4f, 0x67, 0x67, 0x53], 0);
	out[5] = flags;
	view.setUint32(6, granule % 2 ** 32, true);
	view.setUint32(10, Math.floor(granule / 2 ** 32), true);
	view.setUint32(14, 0x4b43424f, true);
	view.setUint32(18, sequence, true);
	out[26] = lacing.length;
	out.set(lacing, 27);
	let at = 27 + lacing.length;
	for (const packet of packets) {
		out.set(packet, at);
		at += packet.length;
	}
	view.setUint32(22, crc(out), true);
	return out;
}

function oggOpus(desc: Description, packets: Uint8Array[], priming: number): Uint8Array {
	const head = new Uint8Array(19);
	const headView = new DataView(head.buffer);
	head.set(new TextEncoder().encode("OpusHead"), 0);
	head[8] = 1;
	head[9] = desc.channels;
	headView.setUint16(10, Math.round((priming * 48_000) / (desc.sampleRate || 48_000)), true);
	headView.setUint32(12, desc.sampleRate || 48_000, true);
	const vendor = new TextEncoder().encode("knightcode");
	const tags = new Uint8Array(8 + 4 + vendor.length + 4);
	tags.set(new TextEncoder().encode("OpusTags"), 0);
	new DataView(tags.buffer).setUint32(8, vendor.length, true);
	tags.set(vendor, 12);
	const pages = [page([head], 0, 0, 0x02), page([tags], 0, 1, 0)];
	let granule = 0;
	let batch: Uint8Array[] = [];
	let segments = 0;
	for (const [index, packet] of packets.entries()) {
		const need = Math.floor(packet.length / 255) + 1;
		if (segments + need > 255) {
			pages.push(page(batch, granule, pages.length, 0));
			batch = [];
			segments = 0;
		}
		batch.push(packet);
		segments += need;
		granule += opusSamples(packet);
		if (index === packets.length - 1) pages.push(page(batch, granule, pages.length, 0x04));
	}
	const out = new Uint8Array(pages.reduce((sum, part) => sum + part.length, 0));
	let at = 0;
	for (const part of pages) {
		out.set(part, at);
		at += part.length;
	}
	return out;
}

function wav(desc: Description, data: Uint8Array): Uint8Array {
	// CAF's PCM is big-endian unless flagged little (flag 2); WAV's is little-endian.
	const bytesPer = desc.bitsPerChannel / 8;
	const samples = data.slice();
	if ((desc.flags & 2) === 0 && bytesPer > 1)
		for (let i = 0; i + bytesPer <= samples.length; i += bytesPer) samples.subarray(i, i + bytesPer).reverse();
	const out = new Uint8Array(44 + samples.length);
	const view = new DataView(out.buffer);
	const write = (at: number, word: string) => out.set(new TextEncoder().encode(word), at);
	write(0, "RIFF");
	view.setUint32(4, 36 + samples.length, true);
	write(8, "WAVE");
	write(12, "fmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, desc.flags & 1 ? 3 : 1, true);
	view.setUint16(22, desc.channels, true);
	view.setUint32(24, desc.sampleRate, true);
	view.setUint32(28, desc.sampleRate * desc.channels * bytesPer, true);
	view.setUint16(32, desc.channels * bytesPer, true);
	view.setUint16(34, desc.bitsPerChannel, true);
	write(36, "data");
	view.setUint32(40, samples.length, true);
	out.set(samples, 44);
	return out;
}

/** A CAF file as a file speech-to-text takes: Opus as Ogg, PCM as WAV. Throws, in words, for anything else. */
export function fromCaf(bytes: Uint8Array): { bytes: Uint8Array; mime: string; extension: string } {
	const found = chunks(bytes);
	const desc = found.desc;
	if (!desc || !found.data) throw new Error("the voice note's file is damaged");
	if (desc.format === "lpcm") return { bytes: wav(desc, found.data), mime: "audio/wav", extension: "wav" };
	if (desc.format !== "opus")
		throw new Error(`the voice note is in a format that cannot be read (${desc.format.trim()})`);
	const packets: Uint8Array[] = [];
	if (found.sizes) {
		let at = 0;
		for (const size of found.sizes) {
			if (at + size > found.data.length) break;
			packets.push(found.data.subarray(at, at + size));
			at += size;
		}
	} else if (desc.bytesPerPacket > 0)
		for (let at = 0; at + desc.bytesPerPacket <= found.data.length; at += desc.bytesPerPacket)
			packets.push(found.data.subarray(at, at + desc.bytesPerPacket));
	if (packets.length === 0) throw new Error("the voice note has no sound in it");
	return { bytes: oggOpus(desc, packets, found.priming), mime: "audio/ogg", extension: "ogg" };
}
