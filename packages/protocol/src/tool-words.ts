const DESTROYING = new Set([
	"delete",
	"del",
	"trash",
	"destroy",
	"erase",
	"purge",
	"wipe",
	"discard",
	"remove",
	"archive",
	"drop",
]);

export function toolWords(name: string): string[] {
	return name
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.split(/[^A-Za-z0-9]+/)
		.filter(Boolean)
		.map((word) => word.toLowerCase());
}

export function destroysByName(name: string, appId?: string): boolean {
	let words = toolWords(name);
	const prefix = appId ? toolWords(appId) : [];
	if (prefix.length && prefix.every((word, i) => words[i] === word)) words = words.slice(prefix.length);
	if (words[0] === "mutate") words = words.slice(1);
	return words[0] !== undefined && DESTROYING.has(words[0]);
}
