// Sending a picked file: a small one in one request, a large one in parts with progress, a failed part sent again on
// its own, and a refusal not retried.
import { ApiError, type FileRef } from "@knightcode/bots-protocol";
import { describe, expect, it } from "vitest";
import { bytesToBase64, ONE_REQUEST_MAX, uploadPicked } from "../src/chat/upload.ts";

const fileOf = (size: number, name = "log.txt") =>
	Object.assign(new Blob([new Uint8Array(size).map((_, at) => at % 256)], { type: "text/plain" }), { name });
const ref = (size: number) => ({ id: "file_1", name: "log.txt", size }) as FileRef;

function fakeApi(fail: (index: number, attempt: number) => Error | undefined = () => undefined) {
	const calls: string[] = [];
	const parts = new Map<number, string>();
	const attempts = new Map<number, number>();
	const api = {
		uploadFile: async ({ data }: { data: string }) => {
			calls.push("one");
			return ref(atob(data).length);
		},
		startUpload: async ({ size }: { size: number }) => {
			calls.push("start");
			return { id: "up_1", partBytes: 1024, parts: Math.ceil(size / 1024) };
		},
		uploadPart: async ({ index, data }: { index: number; data: string }) => {
			const attempt = (attempts.get(index) ?? 0) + 1;
			attempts.set(index, attempt);
			calls.push(`part ${index}`);
			const error = fail(index, attempt);
			if (error) throw error;
			parts.set(index, data);
			return { ok: true };
		},
		finishUpload: async () => {
			calls.push("finish");
			return ref([...parts.values()].reduce((sum, data) => sum + atob(data).length, 0));
		},
	};
	return { api: api as unknown as Parameters<typeof uploadPicked>[0], calls, parts };
}

describe("uploadPicked", () => {
	it("sends a small file in one request", async () => {
		const { api, calls } = fakeApi();
		expect((await uploadPicked(api, fileOf(10), { kind: "attachment" })).size).toBe(10);
		expect(calls).toEqual(["one"]);
	});

	it("sends a large file in parts, in order, with progress, and finishes it", async () => {
		const { api, calls, parts } = fakeApi();
		const size = ONE_REQUEST_MAX + 1;
		const shares: number[] = [];
		// partBytes from the server (1 KiB here) decides the split.
		const done = await uploadPicked(api, fileOf(size), { kind: "attachment", botId: "b1" }, (share) =>
			shares.push(share),
		);
		expect(done.size).toBe(size);
		expect(calls[0]).toBe("start");
		expect(calls.at(-1)).toBe("finish");
		expect(parts.size).toBe(Math.ceil(size / 1024));
		expect(atob(parts.get(parts.size - 1)!).length).toBe(1);
		expect(shares.at(-1)).toBe(1);
	});

	it("sends a failed part again on its own, and does not retry a refusal", async () => {
		const flaky = fakeApi((index, attempt) => (index === 2 && attempt === 1 ? new Error("network") : undefined));
		await uploadPicked(flaky.api, fileOf(ONE_REQUEST_MAX + 1), { kind: "attachment" });
		expect(flaky.calls.filter((call) => call === "part 2")).toHaveLength(2);
		expect(flaky.calls.filter((call) => call === "part 1")).toHaveLength(1);
		const refused = fakeApi((index) => (index === 0 ? new ApiError(400, "upload", "Part 0 is wrong") : undefined));
		await expect(uploadPicked(refused.api, fileOf(ONE_REQUEST_MAX + 1), { kind: "attachment" })).rejects.toThrow(
			"Part 0 is wrong",
		);
		expect(refused.calls.filter((call) => call === "part 0")).toHaveLength(1);
	});

	it("turns bytes into base64 in slices", () => {
		const bytes = new Uint8Array(100_000).map((_, at) => at % 256);
		expect(bytesToBase64(bytes)).toBe(Buffer.from(bytes).toString("base64"));
	});
});
