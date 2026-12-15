import { GITHUB_EVENTS } from "@heygofer/protocol";
import { expect, it } from "vitest";
import { hmacHex } from "../src/auth/util.ts";
import { eventName, githubDelivery } from "../src/routines/index.ts";

it("offers only GitHub events the API produces, and every one it produces", () => {
	const produced = [
		eventName("pull_request", { action: "opened" }),
		eventName("pull_request", { action: "synchronize" }),
		eventName("pull_request", { action: "closed", pull_request: { merged: true } }),
		eventName("pull_request", { action: "closed", pull_request: { merged: false } }),
		eventName("pull_request", { action: "review_requested" }),
		eventName("pull_request_review", { action: "submitted", review: { state: "approved" } }),
		eventName("pull_request_review", { action: "submitted", review: { state: "changes_requested" } }),
		eventName("pull_request_review", { action: "submitted", review: { state: "commented" } }),
		eventName("issue_comment", { action: "created", issue: { pull_request: {} } }),
		eventName("issue_comment", { action: "created", issue: {} }),
		eventName("pull_request_review_comment", { action: "created" }),
		eventName("pull_request_review_thread", { action: "resolved" }),
		eventName("pull_request_review_thread", { action: "unresolved" }),
		eventName("issues", { action: "opened" }),
		eventName("issues", { action: "assigned" }),
		eventName("check_suite", { action: "completed", check_suite: { conclusion: "success" } }),
		eventName("check_suite", { action: "completed", check_suite: { conclusion: "failure" } }),
	];
	expect(GITHUB_EVENTS.map(([name]) => name).sort()).toEqual([...produced].sort());
});

it("reads a signed delivery of the shape GitHub sends, and ignores one whose fields have other types", async () => {
	const app = { webhookSecret: "secret", appId: "4242" };
	const deliver = async (event: string, payload: unknown) => {
		const raw = JSON.stringify(payload);
		return githubDelivery({ event, raw, signature: `sha256=${await hmacHex("secret", raw)}` }, app);
	};
	const opened = {
		action: "opened",
		repository: { full_name: "Owner/Repo", private: true },
		sender: { id: 7, login: "octocat", type: "User" },
		installation: { id: 42 },
		pull_request: {
			number: 7,
			title: "Add a feature",
			body: null,
			html_url: "https://github.com/Owner/Repo/pull/7",
			base: { ref: "main", sha: "abc" },
			merged: null,
		},
	};
	expect(await deliver("pull_request", opened)).toMatchObject({
		kind: "event",
		event: {
			routeKey: "owner/repo",
			title: "pr.opened #7 in Owner/Repo",
			fields: { event: "pr.opened", branch: "main", user: "octocat", installation: "42" },
		},
	});
	expect(await deliver("pull_request", { ...opened, repository: { full_name: 42 } })).toEqual({ kind: "none" });
	expect(await deliver("pull_request", { ...opened, pull_request: { ...opened.pull_request, number: "7" } })).toEqual({
		kind: "none",
	});
	expect(await deliver("installation", { action: "created", installation: { id: "42" } })).toEqual({ kind: "none" });
	expect(await deliver("installation", { action: "created", installation: { id: 42 }, sender: { id: 9 } })).toEqual({
		kind: "installation",
		action: "created",
		installation: "42",
		senderId: "9",
	});
	expect(
		await githubDelivery({ event: "pull_request", raw: "{", signature: `sha256=${await hmacHex("secret", "{")}` }, app),
	).toEqual({ kind: "none" });
});
