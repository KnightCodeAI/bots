const MARK = "/bot/";

export const computerName = (accountId: string, privateBotId?: string) =>
	privateBotId ? `${accountId}${MARK}${privateBotId}` : accountId;

export function parseComputerName(name: string): { accountId: string; botId?: string } {
	const at = name.indexOf(MARK);
	return at < 0 ? { accountId: name } : { accountId: name.slice(0, at), botId: name.slice(at + MARK.length) };
}
