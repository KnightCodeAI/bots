export const passesUnderEveryone = (memberIds: readonly string[]): string[] =>
	memberIds.filter((_, index) => index % 2 === 1);
