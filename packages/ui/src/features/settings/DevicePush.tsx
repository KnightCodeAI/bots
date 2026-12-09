// Notifications on this device: Web Push for approvals, questions and replies, sent once you are away from every app.
// The device's switch shows where the web app registered its service worker; iPhones need the app on the home screen
// first. What you are notified about, by kind, applies to every device and shows everywhere.
import type { NotificationChoices } from "@bots/protocol";
import { useState } from "react";
import { Toggle } from "../../primitives/Toggle.tsx";
import { useResource, useStore } from "../../client/store.ts";
import { SettingsCard, SettingsRow, SettingsSection } from "../../primitives/settings-parts.tsx";
import { usePromise } from "../../framework/hooks.ts";

/** The kinds the owner chooses between, in the order Settings lists them. */
const KINDS: { key: keyof NotificationChoices; title: string; hint: string }[] = [
	{ key: "needsYou", title: "When a bot needs you", hint: "Approvals, questions and sign-ins." },
	{ key: "replies", title: "Replies", hint: "A bot finished what you asked." },
	{ key: "routines", title: "Routines", hint: "A routine's report, or one paused after failing." },
	{ key: "prepared", title: "Prepared work", hint: "Something a bot got ready on its own." },
	{ key: "problems", title: "Problems", hint: "A bot stopped making progress." },
	{
		key: "previews",
		title: "Show what it's about",
		hint: "The first words of the reply or request, not only the bot's name.",
	},
];

/** What every device is told about, by kind; each bot's own notification setting still applies. */
function NotificationKinds() {
	const store = useStore();
	const { data } = useResource("notification-choices", (api) => api.getNotificationChoices({}));
	if (!data) return null;
	const save = (patch: Partial<NotificationChoices>) =>
		void store.api.updateNotificationChoices(patch).then(() => store.reload("notification-choices"));
	return (
		<SettingsCard>
			{KINDS.map((kind) => (
				<SettingsRow
					key={kind.key}
					title={kind.title}
					hint={kind.hint}
					control={
						<Toggle label={kind.title} checked={data[kind.key]} onCheckedChange={(on) => save({ [kind.key]: on })} />
					}
				/>
			))}
		</SettingsCard>
	);
}

type State = "unsupported" | "install" | "blocked" | "off" | "on";

/** A base64url VAPID key as the bytes pushManager.subscribe takes. */
const keyBytes = (key: string) =>
	Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** The web app's worker once it is active; it never settles where none registers (the desktop app), hiding the row. */
async function registration(): Promise<ServiceWorkerRegistration | undefined> {
	return "serviceWorker" in navigator ? navigator.serviceWorker.ready : undefined;
}

async function currentState(): Promise<State> {
	const reg = await registration();
	if (!reg) return "unsupported";
	// Safari exposes push only to apps added to the home screen.
	if (!("PushManager" in window)) return "install";
	if (Notification.permission === "denied") return "blocked";
	return (await reg.pushManager.getSubscription()) ? "on" : "off";
}

const HINTS: Record<Exclude<State, "unsupported">, string> = {
	install: "Add KnightCode Bots to your Home Screen to get notifications.",
	blocked: "Notifications are blocked for this site in your browser's settings.",
	off: "Approvals, questions and replies, once you're away from every app.",
	on: "Approvals, questions and replies, once you're away from every app.",
};

export function DevicePush() {
	const store = useStore();
	const [chosen, setState] = useState<State>();
	const initial = usePromise(currentState, []).data;
	const state = chosen ?? initial;
	const [failed, setFailed] = useState(false);
	const device = state !== undefined && state !== "unsupported";
	const turn = async (on: boolean) => {
		setFailed(false);
		try {
			const reg = await registration();
			if (!reg) return;
			if (on) {
				const permission = await Notification.requestPermission();
				if (permission !== "granted") return setState(permission === "denied" ? "blocked" : "off");
				const { publicKey } = await store.api.getPushKey({});
				const subscription = await reg.pushManager.subscribe({
					userVisibleOnly: true,
					applicationServerKey: keyBytes(publicKey),
				});
				await store.api.subscribePush({ subscription: subscription.toJSON() });
			} else {
				const subscription = await reg.pushManager.getSubscription();
				if (subscription) {
					await store.api.unsubscribePush({ endpoint: subscription.endpoint });
					await subscription.unsubscribe();
				}
			}
			setState(await currentState());
		} catch {
			setFailed(true);
		}
	};
	return (
		<SettingsSection
			title="Notifications"
			hint="Sent once you are away from every app. Each bot's own setting still applies."
		>
			{device && (
				<SettingsCard>
					<SettingsRow
						title="Notifications on this device"
						hint={failed ? "This browser couldn't turn notifications on." : HINTS[state]}
						control={
							<Toggle
								label="Notifications on this device"
								checked={state === "on"}
								disabled={state === "install" || state === "blocked"}
								onCheckedChange={(on) => void turn(on)}
							/>
						}
					/>
				</SettingsCard>
			)}
			<NotificationKinds />
		</SettingsSection>
	);
}
