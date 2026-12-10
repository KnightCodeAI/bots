import { describe, expect, it } from "vitest";
import { channelInputText } from "../src/channels/replies.ts";
import type { ChannelLink, InboundMessage } from "../src/channels/contract.ts";
import { messageSource, TEXTING_NOTE, withoutRoomNotes } from "../src/threads/live-view.ts";

const link = (channel: string, mode: ChannelLink["mode"] = "direct") =>
	({ channel, mode, botId: "b1", externalChat: "chat-1" }) as unknown as ChannelLink;
const inbound = (channel: string, text = "what's on tomorrow?") =>
	({ channel, externalChat: "chat-1", externalUser: "owner", text }) as unknown as InboundMessage;

describe("texting note", () => {
	it("asks for a text-message answer to the owner's own chat-app message, and hides from the chat view", () => {
		const said = channelInputText(link("telegram"), inbound("telegram"), false, undefined);
		expect(said).toBe(`what's on tomorrow?\n\n${TEXTING_NOTE}`);
		expect(withoutRoomNotes(said)).toBe("what's on tomorrow?");
		expect(messageSource(said)).toBe("owner");
	});

	it("leaves email, the API, outside senders and listening chats as they were", () => {
		expect(channelInputText(link("email"), inbound("email"), false, undefined)).not.toContain(TEXTING_NOTE);
		expect(channelInputText(link("api"), inbound("api"), false, undefined)).not.toContain(TEXTING_NOTE);
		expect(channelInputText(link("whatsapp"), inbound("whatsapp"), true, undefined)).not.toContain(TEXTING_NOTE);
		expect(channelInputText(link("slack", "listen"), inbound("slack"), false, undefined)).not.toContain(TEXTING_NOTE);
	});
});
