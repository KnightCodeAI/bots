import type { Channels, ChatAppId } from "@heygofer/protocol";
import { useState } from "react";
import { formatTime } from "../../framework/time.ts";
import { Button } from "../../primitives/Button.tsx";
import { Input } from "../../primitives/Input.tsx";
import { useToast } from "../../primitives/Toast.tsx";
import { useStore } from "../../client/store.ts";
import { SettingsCard, SettingsRow, SettingsSection } from "../../primitives/settings-parts.tsx";

export function ChatApps({ data }: { data: Channels }) {
	return (
		<>
			{(data.chatApps ?? []).map((app) =>
				app.id === "imessage" ? (
					<IMessage key={app.id} data={data} how={app.how} />
				) : (
					<SettingsSection key={app.id} title={app.name} hint={`Get a code. ${app.how} It works for 10 minutes.`}>
						<SettingsCard>
							<CodeRow app={app.id} />
						</SettingsCard>
					</SettingsSection>
				),
			)}
		</>
	);
}

function CodeRow({ app }: { app: ChatAppId }) {
	const store = useStore();
	const toast = useToast();
	const [code, setCode] = useState<{ code: string; expiresAt: number }>();
	return (
		<>
			<SettingsRow
				title="Link a chat"
				control={
					<div className="kb-set-inline">
						<Button
							variant="subtle"
							size="sm"
							onClick={() =>
								void store.api
									.createChatAppCode({ app })
									.then(setCode)
									.catch((error: unknown) =>
										toast({
											text: "No code",
											detail: error instanceof Error ? error.message : "Try again.",
											tone: "error",
										}),
									)
							}
						>
							Get code
						</Button>
					</div>
				}
			/>
			{code && (
				<div className="kb-set-pad">
					<span className="kb-code-chip" data-ref={`${app}-code`}>
						{code.code}
					</span>
					<span className="kb-set-row__hint">Valid until {formatTime(code.expiresAt)}.</span>
				</div>
			)}
		</>
	);
}

const IMESSAGE_HINT = {
	photon:
		"iMessage runs through Photon, no Mac needed. Make a free project at app.beta.photon.codes, add your phone number under iMessage, and give its project ID and API key here. Then text the number Photon gives you.",
	bluebubbles:
		"iMessage runs through BlueBubbles on your own Mac, signed in to Messages with an Apple ID for your bots. Give its address and password; messages to that Apple ID then reach your bots.",
};

function IMessage({ data, how }: { data: Channels; how: string }) {
	const store = useStore();
	const [via, setVia] = useState<"photon" | "bluebubbles">("photon");
	const [url, setUrl] = useState("");
	const [password, setPassword] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();
	const connected = data.imessage;
	const photon = via === "photon";
	const connect = async () => {
		setBusy(true);
		setError(undefined);
		try {
			await store.api.connectIMessage(
				photon ? { photonProjectId: url.trim(), photonApiKey: password.trim() } : { url: url.trim(), password },
			);
			setPassword("");
			store.reload("channels");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "The server could not be connected.");
		} finally {
			setBusy(false);
		}
	};
	return (
		<SettingsSection
			title="iMessage"
			hint={connected ? `Get a code. ${how} It works for 10 minutes.` : IMESSAGE_HINT[via]}
		>
			<SettingsCard>
				{connected ? (
					<>
						<SettingsRow
							title={connected.via === "photon" ? "Photon project" : "Your server"}
							hint={connected.url}
							control={
								<Button
									variant="subtle"
									size="sm"
									onClick={() => void store.api.disconnectIMessage({}).then(() => store.reload("channels"))}
								>
									Disconnect
								</Button>
							}
						/>
						<CodeRow app="imessage" />
					</>
				) : (
					<form
						className="kb-set-pad"
						onSubmit={(event) => {
							event.preventDefault();
							void connect();
						}}
					>
						<Input
							aria-label={photon ? "Photon project ID" : "BlueBubbles server address"}
							placeholder={photon ? "pho_prj_…" : "https://your-mac.example.com"}
							inputMode={photon ? "text" : "url"}
							value={url}
							onChange={(e) => setUrl(e.target.value)}
						/>
						<Input
							aria-label={photon ? "Photon API key" : "BlueBubbles server password"}
							type="password"
							placeholder={photon ? "pho_sk_…" : "Server password"}
							value={password}
							onChange={(e) => setPassword(e.target.value)}
						/>
						<div className="kb-set-inline">
							<Button type="submit" variant="subtle" size="sm" disabled={busy || !url.trim() || !password}>
								{busy ? "Connecting…" : "Connect"}
							</Button>
							<button
								type="button"
								className="kb-link-button"
								onClick={() => {
									setVia(photon ? "bluebubbles" : "photon");
									setUrl("");
									setPassword("");
									setError(undefined);
								}}
							>
								{photon ? "Use BlueBubbles on my Mac" : "Use Photon"}
							</button>
							{error && (
								<span className="kb-settings__hint" role="alert">
									{error}
								</span>
							)}
						</div>
					</form>
				)}
			</SettingsCard>
		</SettingsSection>
	);
}
