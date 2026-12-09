// The channel contract: link an outside chat to a user's bot, receive its messages into the bot's thread, send replies.
// A sender is built with what it needs (the provider's token, the account's credentials), and verifying a webhook is
// each provider's own function.

/** "api": work sent through an API key; its chat is the task, and the answer is kept on it. */
export type ChannelId =
	| "telegram"
	| "slack"
	| "email"
	| "api"
	// Linked by a code, as Telegram is (chat-apps.ts).
	| "discord"
	| "whatsapp"
	| "teams"
	| "googlechat"
	| "imessage";

/** A message from outside, as one channel received it. */
export interface InboundMessage {
	channel: ChannelId;
	/** The chat it came from: a Telegram chat id, "team:user" for a Slack DM, an email address. */
	externalChat: string;
	/** Who sent it, in the channel's terms. */
	externalUser: string;
	text: string;
	/** The channel's id for the message, to reply to it. */
	messageId?: string;
	/** Email threading of the message received. */
	references?: string[];
	subject?: string;
	/** In a group: whether the message names the bot or replies to it. */
	mentioned?: boolean;
	/** In a group: its name, when the message carries it. */
	title?: string;
	/** The files it carries: a voice note, a picture, a document. Fetched only once it reaches a bot that answers. */
	attachments?: InboundAttachment[];
}

/** A file a chat message carries, as the chat app names it. */
export interface InboundAttachment {
	name: string;
	mime: string;
	/** Its size in bytes, when the app says. */
	size?: number;
	/** A voice note recorded in the chat app, to be heard, rather than an audio file sent along. */
	voice?: boolean;
	/** Its bytes, from the chat app, fetched for the account the message reached (whose install of the app may hold the key). */
	load(accountId: string): Promise<Uint8Array>;
}

export interface ChannelLink {
	channel: ChannelId;
	externalChat: string;
	accountId: string;
	botId: string;
	mode: "direct" | "mentions" | "listen";
	/**
	 * The chat is the account's, shared by its bots, and this message was routed to `botId`: replies say which bot
	 * is speaking. Absent for a chat pinned to one bot.
	 */
	routed?: boolean;
}

/** A linked chat as stored: the account's, pinned to `botId` or (without it) routed message by message. */
export interface StoredLink extends Omit<ChannelLink, "botId" | "routed"> {
	botId?: string;
	/** The bot a routed chat was talking to last, and when. */
	lastBotId?: string;
	lastRoutedAt?: number;
}

/** A picture to send with a message, and the text to send in its place where the picture cannot go. */
export interface OutboundImage {
	name: string;
	png: Uint8Array;
	/** What it shows, as a caption. */
	alt: string;
	fallback: string;
}

/** A voice note to send with a message, and the text to send in its place where sound cannot go. */
export interface OutboundAudio {
	name: string;
	mime: string;
	bytes: Uint8Array;
	fallback: string;
}

/** A reply or a message to send on a channel. */
export interface ChannelOutbound {
	text: string;
	/** Pictures to send with it (a bot's charts). One that cannot be delivered is sent as its `fallback` text. */
	images?: OutboundImage[];
	/** Voice notes the bot made for it: sent as sound where the app takes it, otherwise as their `fallback` text. */
	audio?: OutboundAudio[];
	/** Reply to this message (keeps email threads and Telegram replies together). */
	replyTo?: string;
	references?: string[];
	subject?: string;
	/**
	 * What the message is: the run's answer (the default), a progress line while it works, that it waits on the owner,
	 * or that it was not taken (paused, a cap reached). Chat apps send each alike; work sent through the API records it.
	 */
	purpose?: "reply" | "progress" | "waiting" | "refused";
	/** The bot speaking in a chat shared by the account's bots: Slack posts under its name, other apps lead with it. */
	speaker?: string;
}

export type ChannelDelivery = { ok: true; messageId?: string } | { ok: false; error: string; retryable: boolean };

/** Sends on one channel. */
export interface ChannelSender {
	send(link: ChannelLink, message: ChannelOutbound): Promise<ChannelDelivery>;
}

/** Every channel's sender; one not set up answers `ok: false` with why. */
export type ChannelSenders = Record<ChannelId, ChannelSender>;

/** A sender for a channel that is not set up: nothing is sent, and the reason says so. */
export const notSetUp = (error: string): ChannelSender => ({
	send: async () => ({ ok: false, error, retryable: false }),
});
