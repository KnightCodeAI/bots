import { BillingSchema, ChannelLinkSchema, ChannelsSchema, ChatAppIdSchema } from "../entities.ts";
import { Id, None, Obj, Ok, Opt, Url, route } from "./define.ts";
import { Type } from "typebox";

export const CHANNEL_ROUTES = [
	route("getChannels", "GET", "/api/channels", None, ChannelsSchema),
	route(
		"createTelegramCode",
		"POST",
		"/api/channels/telegram/code",
		/** The chat it links is the account's, shared by all its bots. */
		None,
		Obj({ code: Type.String(), expiresAt: Type.Number() }),
	),
	route("slackInstall", "POST", "/api/channels/slack/install", None, Url),
	route(
		"createSlackChannelCode",
		"POST",
		"/api/channels/slack/code",
		None,
		Obj({ code: Type.String(), expiresAt: Type.Number() }),
	),
	route("linkSlackDms", "POST", "/api/channels/slack/dms", None, ChannelLinkSchema),
	route(
		"createChatAppCode",
		"POST",
		"/api/channels/apps/:app/code",
		Obj({ app: ChatAppIdSchema }),
		Obj({ code: Type.String(), expiresAt: Type.Number() }),
		"A code to link a chat in Discord, WhatsApp, Teams, Google Chat or iMessage for all the account's bots.",
	),
	route(
		"connectIMessage",
		"PUT",
		"/api/channels/imessage",
		Obj({
			photonProjectId: Opt(Type.String({ minLength: 1, maxLength: 200 })),
			photonApiKey: Opt(Type.String({ minLength: 1, maxLength: 500 })),
			url: Opt(Type.String({ minLength: 1, maxLength: 500 })),
			password: Opt(Type.String({ minLength: 1, maxLength: 500 })),
		}),
		Obj({ webhookUrl: Type.String() }),
		"The owner's iMessage line, a Photon project or BlueBubbles on their Mac: checked, kept, and its webhook registered.",
	),
	route("disconnectIMessage", "DELETE", "/api/channels/imessage", None, Ok),
	route(
		"updateChannelLink",
		"PATCH",
		"/api/channels/links/:id",
		Type.With(
			Obj({
				id: Id,
				botId: Opt(Type.Union([Id, Type.Null()])),
				mode: Opt(ChannelLinkSchema.properties.mode),
				rules: Opt(Type.String()),
			}),
			{ description: "`botId` pins the conversation to a bot; null shares it with every bot again." },
		),
		ChannelLinkSchema,
	),
	route("deleteChannelLink", "DELETE", "/api/channels/links/:id", Obj({ id: Id }), Ok),

	route("getBilling", "GET", "/api/billing", None, BillingSchema),
	route("subscribe", "POST", "/api/billing/subscribe", None, Url),
	route("cancelSubscription", "POST", "/api/billing/cancel", None, BillingSchema),
	route(
		"topUp",
		"POST",
		"/api/billing/top-up",
		Obj({ amount: Type.Number({ minimum: 5 }) }),
		Url,
		"Dollars, at least 5.",
	),
	route(
		"setSpendingLimit",
		"PUT",
		"/api/billing/limit",
		Obj({ limit: Type.Union([Type.Number({ minimum: 0 }), Type.Null()]) }),
		BillingSchema,
	),
	route(
		"setAutoTopUp",
		"PUT",
		"/api/billing/auto-top-up",
		Obj({
			enabled: Type.Boolean(),
			threshold: Opt(Type.Number({ minimum: 0 })),
			amount: Opt(Type.Number({ minimum: 5 })),
		}),
		BillingSchema,
	),
] as const;
