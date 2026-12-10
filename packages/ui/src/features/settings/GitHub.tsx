import type { GitHubSettings } from "@bots/protocol";
import { Building2, ExternalLink, UserRound } from "../../primitives/icons/index.ts";
import { Button } from "../../primitives/Button.tsx";
import { navigate } from "../../framework/routes.ts";
import { useResource, useStore } from "../../client/store.ts";
import { NotLoaded, SettingsCard, SettingsRow, SettingsSection } from "../../primitives/settings-parts.tsx";
import { useEventListener, pageWindow } from "../../framework/hooks.ts";

const KEY = "github-settings";

export function AddGitHubApp() {
	const { data } = useResource(KEY, (api) => api.getGitHubSettings({}));
	if (!data?.installUrl) return null;
	return (
		<Button variant="primary" size="sm" className="kb-set-header-button" onClick={() => openInstall(data)}>
			Add GitHub App
		</Button>
	);
}

const openInstall = (data: GitHubSettings) =>
	data.installUrl && window.open(data.installUrl, "_blank", "noopener,noreferrer");

export function GitHub() {
	const store = useStore();
	const { data, error, reload } = useResource(KEY, (api) => api.getGitHubSettings({}));
	useEventListener(pageWindow, "focus", () => store.reload(KEY));
	if (!data) return <NotLoaded error={error} onRetry={reload} />;
	return (
		<>
			<p className="kb-set-section__hint kb-github-settings__intro">
				Bots comment on pull requests and issues, and GitHub events can start their routines, in the repositories you
				choose.
			</p>
			<SettingsSection
				title="GitHub"
				hint="The KnightCode Bots app reaches only the repositories you choose on GitHub."
			>
				<SettingsCard>
					{!data.installUrl ? (
						<SettingsRow title="Not available" hint="This server has no GitHub App set up." />
					) : (
						<>
							{!data.githubLinked && (
								<SettingsRow
									first
									title="Sign in with GitHub first"
									hint="An installation finds your account through your GitHub sign-in."
									control={
										<Button
											variant="subtle"
											size="sm"
											onClick={() => navigate({ name: "settings", section: "account" })}
										>
											Open Sign-in
										</Button>
									}
								/>
							)}
							{data.installations.map((installation, index) => (
								<SettingsRow
									key={installation.id}
									first={index === 0 && data.githubLinked}
									title={
										<span className="kb-github-settings__account">
											{installation.organization ? (
												<Building2 size={14} aria-hidden />
											) : (
												<UserRound size={14} aria-hidden />
											)}{" "}
											{installation.account}
										</span>
									}
									hint={`${installation.organization ? "Organization" : "Personal account"} · ${installation.repositories === "all" ? "All repositories" : "Selected repositories"}`}
									control={
										<a className="kb-pill" href={installation.manageUrl} target="_blank" rel="noreferrer noopener">
											Manage <ExternalLink size={12} aria-hidden />
										</a>
									}
								/>
							))}
							{data.installations.length === 0 && (
								<SettingsRow
									first={data.githubLinked}
									title="Not installed yet"
									hint="Install the app on GitHub and choose the repositories bots may work in."
									control={
										<Button variant="primary" size="sm" disabled={!data.githubLinked} onClick={() => openInstall(data)}>
											Add GitHub App
										</Button>
									}
								/>
							)}
						</>
					)}
				</SettingsCard>
			</SettingsSection>
		</>
	);
}
