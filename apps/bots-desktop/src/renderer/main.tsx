// The Bots desktop window: the shared UI (packages/bots-ui) on the backend the main process signs in to, with
// "Let bots use this computer" and provider sign-ins handed to the main process. Signed out, it offers the browser
// sign-in.
import "@knightcode/bots-ui/styles.css";
import "./app.css";
import { BotsApp, Button, type DesktopHost } from "@knightcode/bots-ui";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { host, signInToBots, useBotsState } from "./backend.ts";

/** "Let bots use this computer", kept and enforced in the main process, and provider sign-ins run from there. */
const desktop: DesktopHost = {
	connectProvider: async (provider) => void (await host().call("bots/connectProvider", { provider })),
	computerAccess: {
		enabled: async () => (await host().call("bots/computer", {})).enabled,
		set: async (enabled) => (await host().call("bots/setComputer", { enabled })).enabled,
	},
};

function App() {
	const state = useBotsState();
	const [waiting, setWaiting] = useState(false);
	const [error, setError] = useState<string>();
	if (state.kind === "ready")
		return <BotsApp api={state.backend.api} connect={state.backend.connect} platform="desktop" desktop={desktop} />;
	if (state.kind === "loading") return null;
	const signIn = async () => {
		setWaiting(true);
		setError(undefined);
		try {
			await signInToBots();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "The sign-in did not finish.");
		} finally {
			setWaiting(false);
		}
	};
	return (
		<main className="desktop-signin">
			<h1>Sign in to KnightCode Bots</h1>
			<p>Your browser opens to sign in; the app signs in once you have.</p>
			<Button variant="primary" disabled={waiting} onClick={() => void signIn()}>
				{waiting ? "Waiting for the browser…" : "Sign in"}
			</Button>
			{error && <p role="alert">{error}</p>}
		</main>
	);
}

createRoot(document.getElementById("root") as HTMLElement).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
