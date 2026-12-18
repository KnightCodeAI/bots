import { CopyButton } from "../../primitives/CopyButton.tsx";
import { Input } from "../../primitives/Input.tsx";

export interface ServerClient {
	id: string;
	secret: string;
}

export function ClientIdFields({
	client,
	onChange,
	callbackUrl,
	open,
	onOpenChange,
}: {
	client: ServerClient;
	onChange: (client: ServerClient) => void;
	callbackUrl?: string;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
}) {
	return (
		<details
			className="kb-add-server__advanced"
			open={open}
			onToggle={(event) => onOpenChange?.(event.currentTarget.open)}
		>
			<summary>The server gave me a client ID</summary>
			{callbackUrl && (
				<div className="kb-client-id__callback">
					<p className="kb-settings__hint">
						In the server's developer settings, register HeyGofer with the address below. Then paste the client ID it
						gives you.
					</p>
					<div className="kb-client-id__address">
						<span>Callback address</span>
						<code>{callbackUrl}</code>
						<CopyButton text={callbackUrl} label="Copy callback address" title="Copy" />
					</div>
				</div>
			)}
			<div className="kb-add-server__pair">
				<Input
					aria-label="Client ID"
					placeholder="Client ID"
					autoComplete="off"
					spellCheck={false}
					value={client.id}
					onChange={(e) => onChange({ ...client, id: e.target.value })}
				/>
				<Input
					type="password"
					autoComplete="new-password"
					aria-label="Client secret"
					placeholder="Client secret (if any)"
					value={client.secret}
					onChange={(e) => onChange({ ...client, secret: e.target.value })}
				/>
			</div>
		</details>
	);
}
