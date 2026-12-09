export async function signOut(): Promise<void> {
	await fetch("/auth/sign-out", { method: "POST", credentials: "same-origin" }).catch(() => undefined);
	location.assign("/");
}
