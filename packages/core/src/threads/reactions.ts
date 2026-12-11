export type Reactions = Record<string, { emoji: string; count: number; mine: boolean }[]>;

export function toggleReaction(reactions: Reactions, entryId: string, emoji: string): Reactions {
	const list = (reactions[entryId] ?? []).map((reaction) => ({ ...reaction }));
	const existing = list.find((reaction) => reaction.emoji === emoji);
	if (!existing) list.push({ emoji, count: 1, mine: true });
	else if (existing.mine) Object.assign(existing, { count: existing.count - 1, mine: false });
	else Object.assign(existing, { count: existing.count + 1, mine: true });
	return { ...reactions, [entryId]: list.filter((reaction) => reaction.count > 0) };
}

export function addReaction(reactions: Reactions, entryId: string, emoji: string): Reactions {
	const list = reactions[entryId] ?? [];
	const existing = list.find((reaction) => reaction.emoji === emoji);
	if (existing && existing.count > (existing.mine ? 1 : 0)) return reactions;
	const added = existing
		? list.map((reaction) => (reaction === existing ? { ...reaction, count: reaction.count + 1 } : reaction))
		: [...list, { emoji, count: 1, mine: false }];
	return { ...reactions, [entryId]: added };
}
