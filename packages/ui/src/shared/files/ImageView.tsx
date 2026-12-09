import type { FileRef } from "@bots/protocol";
import { Download, Maximize2, X } from "../../primitives/icons/index.ts";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect, useState } from "react";
import { IconButton } from "../../primitives/IconButton.tsx";
import { useTopLayer } from "../../primitives/layer.tsx";
import { useStore } from "../../client/store.ts";

export function useFileUrl(file: FileRef): string | undefined {
	return useFileLoad(file).url;
}

function useFileLoad(file: FileRef): { url?: string; failed: boolean; retry: () => void } {
	const store = useStore();
	const [url, setUrl] = useState<string>();
	const [failed, setFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let live = true;
		void store.api.getFile({ id: file.id }).then(
			(result) => live && setUrl(result.url),
			() => live && setFailed(true),
		);
		return () => {
			live = false;
		};
	}, [store, file.id, attempt]);
	return {
		url,
		failed,
		retry: () => {
			setFailed(false);
			setUrl(undefined);
			setAttempt((n) => n + 1);
		},
	};
}

export function InlineImage({ file, caption }: { file: FileRef; caption?: string }) {
	const { url, failed, retry } = useFileLoad(file);
	const [broken, setBroken] = useState(false);
	const [open, setOpen] = useState(false);
	if (failed || broken)
		return (
			<div className="kb-shot kb-shot--failed" role="alert">
				<span>Image couldn't load.</span>
				<button
					type="button"
					className="kb-panel-retry"
					onClick={() => {
						setBroken(false);
						retry();
					}}
				>
					Retry
				</button>
			</div>
		);
	return (
		<>
			<button type="button" className="kb-shot" aria-label="Open image full screen" onClick={() => setOpen(true)}>
				{url ? (
					<img src={url} alt={caption || file.name} loading="lazy" onError={() => setBroken(true)} />
				) : (
					<span className="kb-shot__placeholder" />
				)}
				{url && (
					<span className="kb-shot__expand" aria-hidden="true">
						<Maximize2 size={12} strokeWidth={2} />
					</span>
				)}
			</button>
			{open && url && <ImageLightbox url={url} name={file.name} caption={caption} onClose={() => setOpen(false)} />}
		</>
	);
}

export function ImageLightbox({
	url,
	name,
	caption,
	onClose,
}: {
	url: string;
	name: string;
	caption?: string;
	onClose: () => void;
}) {
	const layer = useTopLayer(true);
	return (
		<DialogPrimitive.Root open={layer !== undefined} onOpenChange={(open) => !open && onClose()}>
			<DialogPrimitive.Portal container={layer}>
				<DialogPrimitive.Overlay className="kb-lightbox__scrim" />
				<DialogPrimitive.Content
					className="kb-lightbox"
					data-theme="dark"
					aria-describedby={undefined}
					onOpenAutoFocus={(event) => {
						event.preventDefault();
						(event.currentTarget as HTMLElement).focus();
					}}
				>
					<DialogPrimitive.Title className="kb-visually-hidden">{caption || name}</DialogPrimitive.Title>
					<div className="kb-lightbox__actions">
						<IconButton
							label="Download"
							variant="ghost"
							size={32}
							icon={<Download size={16} />}
							onClick={() => window.open(url, "_blank", "noopener")}
						/>
						<DialogPrimitive.Close asChild>
							<IconButton label="Close" variant="ghost" size={32} icon={<X size={18} />} />
						</DialogPrimitive.Close>
					</div>
					<div className="kb-lightbox__cell">
						<img className="kb-lightbox__image" src={url} alt={caption || name} />
					</div>
					{caption && <p className="kb-lightbox__caption">{caption}</p>}
				</DialogPrimitive.Content>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	);
}
