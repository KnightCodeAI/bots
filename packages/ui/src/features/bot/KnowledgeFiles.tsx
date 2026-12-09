// Reference documents attached to a bot (a brand guide, a price list): listed in its context by name, read when relevant.
import type { Bot } from "@bots/protocol";
import { FileText, Plus, X } from "../../primitives/icons/index.ts";
import { useRef, useState } from "react";
import { Button } from "../../primitives/Button.tsx";
import { useResource, useStore } from "../../client/store.ts";
import { uploadPicked } from "../../client/upload.ts";

/** The list, an add button, and remove on each file. */
export function KnowledgeFiles({ bot }: { bot: Bot }) {
	const store = useStore();
	const key = `files:${bot.id}:knowledge`;
	const { data } = useResource(key, (api) => api.listFiles({ botId: bot.id, kind: "knowledge" }));
	const input = useRef<HTMLInputElement>(null);
	const [busy, setBusy] = useState(false);
	const add = async (files: FileList | null) => {
		if (!files?.length) return;
		setBusy(true);
		try {
			for (const file of Array.from(files)) await uploadPicked(store.api, file, { kind: "knowledge", botId: bot.id });
			store.reload(key);
		} finally {
			setBusy(false);
		}
	};
	const files = data?.files ?? [];
	return (
		<div className="kb-knowledge">
			{files.length > 0 && (
				<ul className="kb-knowledge__list" aria-label="Knowledge files">
					{files.map((file) => (
						<li key={file.id} className="kb-knowledge__item">
							<FileText size={14} />
							<span className="kb-knowledge__name">{file.name}</span>
							<button
								type="button"
								className="kb-chip__remove"
								aria-label={`Remove ${file.name}`}
								onClick={() => void store.api.deleteFile({ id: file.id }).then(() => store.reload(key))}
							>
								<X size={12} />
							</button>
						</li>
					))}
				</ul>
			)}
			<Button variant="subtle" size="sm" disabled={busy} onClick={() => input.current?.click()}>
				<Plus size={14} /> Add files
			</Button>
			<input
				ref={input}
				type="file"
				multiple
				hidden
				onChange={(event) => void add(event.target.files).then(() => (event.target.value = ""))}
			/>
		</div>
	);
}
