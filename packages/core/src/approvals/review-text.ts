export function cut(text: string, max: number): string {
	const trimmed = text.trim();
	if (trimmed.length <= max) return trimmed;
	const tail = Math.floor((max - 5) * 0.4);
	return `${trimmed.slice(0, max - 5 - tail)} […] ${trimmed.slice(-tail)}`;
}
