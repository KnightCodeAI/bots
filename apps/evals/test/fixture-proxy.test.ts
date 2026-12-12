import { X509Certificate } from "node:crypto";
import { expect, it } from "vitest";
import { fixtureCertificates, integer } from "../src/world/fixture-proxy.ts";

it("writes a DER integer in its shortest form, so a random serial never starts with a padding zero", () => {
	expect(integer(Buffer.from([0x00, 0x01, 0x02]))).toEqual(Buffer.from([0x02, 0x02, 0x01, 0x02]));
	expect(integer(Buffer.from([0x00, 0x00, 0x81]))).toEqual(Buffer.from([0x02, 0x02, 0x00, 0x81]));
	expect(integer(Buffer.from([0x81]))).toEqual(Buffer.from([0x02, 0x02, 0x00, 0x81]));
	expect(integer(Buffer.from([0x00]))).toEqual(Buffer.from([0x02, 0x01, 0x00]));
	const { chain } = fixtureCertificates(["shop.example"]);
	expect(new X509Certificate(chain).subject).toContain("shop.example");
});
