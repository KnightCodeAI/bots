export const BOT_TAG = "tag:knightcode-bot";
export const LOCAL_PROXY = "localhost:1055";

export async function ephemeralKey(input: {
	apiToken: string;
	tailnet?: string;
	apiUrl?: string;
	fetch?: typeof fetch;
}): Promise<string> {
	const base = (input.apiUrl ?? "https://api.tailscale.com").replace(/\/$/, "");
	const response = await (input.fetch ?? fetch)(
		`${base}/api/v2/tailnet/${encodeURIComponent(input.tailnet ?? "-")}/keys`,
		{
			method: "POST",
			headers: { authorization: `Bearer ${input.apiToken}`, "content-type": "application/json" },
			body: JSON.stringify({
				capabilities: {
					devices: { create: { reusable: false, ephemeral: true, preauthorized: true, tags: [BOT_TAG] } },
				},
				expirySeconds: 600,
				description: "KnightCode Bots computer",
			}),
		},
	);
	if (!response.ok) throw new Error(`Tailscale answered ${response.status}`);
	return ((await response.json()) as { key: string }).key;
}

const quote = (value: string) => `'${value.replace(/'/g, `'\\''`)}'`;

export function joinScript(input: { key: string; hostname: string; exitNode?: string }): string {
	return [
		`tailscaled --tun=userspace-networking --socks5-server=${LOCAL_PROXY} --outbound-http-proxy-listen=${LOCAL_PROXY} --state=mem: &`,
		"for _ in $(seq 1 50); do tailscale status >/dev/null 2>&1 && break; sleep 0.2; done",
		[
			"tailscale up",
			`--authkey=${quote(input.key)}`,
			`--hostname=${quote(input.hostname)}`,
			`--advertise-tags=${BOT_TAG}`,
			...(input.exitNode ? [`--exit-node=${quote(input.exitNode)}`, "--exit-node-allow-lan-access=false"] : []),
		].join(" "),
		`export ALL_PROXY=socks5h://${LOCAL_PROXY} HTTP_PROXY=http://${LOCAL_PROXY} HTTPS_PROXY=http://${LOCAL_PROXY}`,
	].join("\n");
}
