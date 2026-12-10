import { useResource } from "../../client/store.ts";

export function firstLink(text: string): string | undefined {
	return /https?:\/\/[^\s)<>\]]+/.exec(text.replace(/\[[^\]]*\]\([^)]*\)/g, ""))?.[0];
}

export function LinkPreview({ url }: { url: string }) {
	const { data } = useResource(`link:${url}`, (api) => api.linkPreview({ url }));
	if (!data?.title) return null;
	return (
		<a className="kb-link-preview" href={url} target="_blank" rel="noreferrer noopener">
			{data.site && <span className="kb-link-preview__site">{data.site}</span>}
			<span className="kb-link-preview__title">{data.title}</span>
			{data.description && <span className="kb-link-preview__description">{data.description}</span>}
		</a>
	);
}
