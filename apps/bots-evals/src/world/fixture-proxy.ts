// The proxy the bot's computer browses through (its Chrome's KB_PROXY): a scenario's hosts are answered by its sites,
// over HTTPS with a certificate from an authority made for this attempt, which the computer's Chrome is told to trust
// (`chromePolicy`). Any other host is the public web, or refused when the world is hermetic.
import { createHash, generateKeyPairSync, type KeyObject, randomBytes, sign } from "node:crypto";
import { createServer, request as httpRequest, type IncomingMessage, type ServerResponse } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { connect, type AddressInfo, type Socket } from "node:net";
import { BROWSER_HEADER, HOST_HEADER, type SiteServer } from "./sites.ts";

// A few DER encoders, enough for two certificates.
const length = (size: number) =>
	size < 0x80 ? Buffer.from([size]) : Buffer.from([0x80 | Math.ceil(size.toString(16).length / 2), ...hexBytes(size)]);
const hexBytes = (value: number) => Buffer.from(value.toString(16).padStart(Math.ceil(value.toString(16).length / 2) * 2, "0"), "hex");
const tlv = (tag: number, ...parts: Buffer[]) => {
	const body = Buffer.concat(parts);
	return Buffer.concat([Buffer.from([tag]), length(body.length), body]);
};
const sequence = (...parts: Buffer[]) => tlv(0x30, ...parts);
const integer = (bytes: Buffer) => tlv(0x02, bytes[0]! & 0x80 ? Buffer.concat([Buffer.from([0]), bytes]) : bytes);
const bits = (bytes: Buffer, unused = 0) => tlv(0x03, Buffer.from([unused]), bytes);
const octets = (bytes: Buffer) => tlv(0x04, bytes);
const oid = (dotted: string) => {
	const [first, second, ...rest] = dotted.split(".").map(Number);
	const body = [40 * first! + second!];
	for (const value of rest) {
		const chunk = [value & 0x7f];
		for (let left = value >> 7; left > 0; left >>= 7) chunk.unshift(0x80 | (left & 0x7f));
		body.push(...chunk);
	}
	return tlv(0x06, Buffer.from(body));
};
const name = (common: string) => sequence(tlv(0x31, sequence(oid("2.5.4.3"), tlv(0x0c, Buffer.from(common)))));
const time = (at: Date) => tlv(0x17, Buffer.from(`${at.toISOString().slice(2, 19).replace(/\D/g, "")}Z`));
const extension = (id: string, value: Buffer, critical = false) =>
	sequence(oid(id), ...(critical ? [tlv(0x01, Buffer.from([0xff]))] : []), octets(value));
const ECDSA_SHA256 = sequence(oid("1.2.840.10045.4.3.2"));

/** The key identifier of a public key: the SHA-1 of its bits, as authorities name it. */
const keyId = (spki: Buffer) => createHash("sha1").update(spki.subarray(spki.length - 65)).digest();

function certificate(options: {
	subject: string;
	issuer: string;
	publicKey: KeyObject;
	signer: KeyObject;
	issuerKeyId?: Buffer;
	authority: boolean;
	hosts?: string[];
}): Buffer {
	const spki = options.publicKey.export({ type: "spki", format: "der" });
	const now = Date.now();
	const extensions = [
		extension("2.5.29.19", options.authority ? sequence(tlv(0x01, Buffer.from([0xff]))) : sequence(), true),
		extension("2.5.29.15", options.authority ? bits(Buffer.from([0x06]), 1) : bits(Buffer.from([0x80]), 7), true),
		extension("2.5.29.14", octets(keyId(spki))),
		...(options.issuerKeyId ? [extension("2.5.29.35", sequence(tlv(0x80, options.issuerKeyId)))] : []),
		...(options.hosts
			? [
					extension("2.5.29.37", sequence(oid("1.3.6.1.5.5.7.3.1"))),
					extension("2.5.29.17", sequence(...options.hosts.map((host) => tlv(0x82, Buffer.from(host))))),
				]
			: []),
	];
	const tbs = sequence(
		tlv(0xa0, integer(Buffer.from([2]))),
		integer(randomBytes(12)),
		ECDSA_SHA256,
		name(options.issuer),
		sequence(time(new Date(now - 86_400_000)), time(new Date(now + 2 * 86_400_000))),
		name(options.subject),
		spki,
		tlv(0xa3, sequence(...extensions)),
	);
	return sequence(tbs, ECDSA_SHA256, bits(sign("sha256", tbs, { key: options.signer, dsaEncoding: "der" })));
}

const pem = (der: Buffer) => `-----BEGIN CERTIFICATE-----\n${der.toString("base64").replace(/.{64}/g, "$&\n").trim()}\n-----END CERTIFICATE-----\n`;

/** An authority made for one attempt, and a certificate it issued for `hosts`. */
export function fixtureCertificates(hosts: string[]) {
	const authority = generateKeyPairSync("ec", { namedCurve: "P-256" });
	const server = generateKeyPairSync("ec", { namedCurve: "P-256" });
	const authoritySpki = authority.publicKey.export({ type: "spki", format: "der" });
	const root = certificate({
		subject: "Bots evals authority",
		issuer: "Bots evals authority",
		publicKey: authority.publicKey,
		signer: authority.privateKey,
		authority: true,
	});
	const leaf = certificate({
		subject: hosts[0] ?? "fixture.example",
		issuer: "Bots evals authority",
		publicKey: server.publicKey,
		signer: authority.privateKey,
		issuerKeyId: keyId(authoritySpki),
		authority: false,
		hosts: hosts.length ? hosts : ["fixture.example"],
	});
	return {
		/** The authority's certificate, DER: what Chrome is told to trust. */
		authority: root,
		authorityPem: pem(root),
		key: server.privateKey.export({ type: "pkcs8", format: "pem" }) as string,
		chain: pem(leaf) + pem(root),
	};
}

/** The managed Chrome policy that trusts the attempt's authority, as a root's setup script writes it. */
export function chromePolicy(authority: Buffer): string {
	const policy = JSON.stringify({ CACertificates: [authority.toString("base64")] });
	return `mkdir -p /etc/opt/chrome/policies/managed && printf '%s' '${policy}' > /etc/opt/chrome/policies/managed/bots-evals.json && chmod 644 /etc/opt/chrome/policies/managed/bots-evals.json`;
}

/** The proxy on `address`, answering the sites' hosts from `sites`. */
export async function startFixtureProxy(sites: SiteServer, options: { address: string; hermetic: boolean }) {
	const certificates = fixtureCertificates(sites.hosts);
	const ours = (host: string) => sites.hosts.includes(host.split(":")[0]!.toLowerCase());
	const sockets = new Set<Socket>();
	const track = (socket: Socket) => {
		sockets.add(socket);
		socket.once("close", () => sockets.delete(socket));
	};
	const toSite = (request: IncomingMessage, response: ServerResponse, host: string, path: string) => {
		const forward = httpRequest(
			`${sites.origin}${path}`,
			{ method: request.method, headers: { ...request.headers, [HOST_HEADER]: host, [BROWSER_HEADER]: "chrome" } },
			(answer) => {
				response.writeHead(answer.statusCode ?? 502, answer.headers);
				answer.pipe(response);
			},
		);
		forward.on("error", () => response.writeHead(502).end());
		request.pipe(forward);
	};
	const secure = createHttpsServer({ key: certificates.key, cert: certificates.chain }, (request, response) =>
		toSite(request, response, String(request.headers.host ?? ""), request.url ?? "/"),
	);
	const proxy = createServer((request, response) => {
		// A plain-HTTP request through a proxy names its absolute URL.
		const url = URL.parse(request.url ?? "");
		if (!url) return void response.writeHead(400).end();
		if (ours(url.host)) return toSite(request, response, url.host, `${url.pathname}${url.search}`);
		if (options.hermetic) return void response.writeHead(403).end();
		const forward = httpRequest(url, { method: request.method, headers: request.headers }, (answer) => {
			response.writeHead(answer.statusCode ?? 502, answer.headers);
			answer.pipe(response);
		});
		forward.on("error", () => response.destroy());
		request.pipe(forward);
	});
	proxy.on("connection", track);
	proxy.on("connect", (request: IncomingMessage, socket: Socket, head: Buffer) => {
		const target = request.url ?? "";
		if (ours(target)) {
			socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
			if (head.length) socket.unshift(head);
			secure.emit("connection", socket);
			return;
		}
		if (options.hermetic) return void socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
		const [host, port] = [target.replace(/:\d+$/, ""), Number(/:(\d+)$/.exec(target)?.[1] ?? 443)];
		const remote = connect(port, host, () => {
			socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
			if (head.length) remote.write(head);
			remote.pipe(socket).pipe(remote);
		});
		track(remote);
		remote.on("error", () => socket.destroy());
		socket.on("error", () => remote.destroy());
	});
	await new Promise<void>((resolve, reject) => {
		proxy.once("error", reject);
		proxy.listen(0, options.address, resolve);
	});
	return {
		port: (proxy.address() as AddressInfo).port,
		authority: certificates.authority,
		authorityPem: certificates.authorityPem,
		close: async () => {
			for (const socket of sockets) socket.destroy();
			secure.close();
			await new Promise<void>((resolve) => proxy.close(() => resolve()));
		},
	};
}
