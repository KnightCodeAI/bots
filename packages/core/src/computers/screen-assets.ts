export function isScreenModule(path: string): boolean {
	return /^(core|vendor)\/[\w\/-]+\.js$/.test(path);
}
