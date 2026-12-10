// A bot's thread: its live view for sockets, the history read back from stored deliveries, the host's entries (cards)
// beside the transcript, the reply and attachment tags that travel inside a user's message, and the checks on replies.
export { historyPage, type FrameText, routineConversation, sinceCleared, viewOfFrames } from "./history.ts";
export { addCard, addHostEntry, findCard, hostEntries, hostEntry, patchCard } from "./host-entries.ts";
export {
	botMessageInput,
	cardAnswerNote,
	preparedTaskNote,
	codingResultNote,
	COMPUTER_ALLOWED_NOTE,
	COMPUTER_DENIED_NOTE,
	type Delivery,
	isKept,
	isQuiet,
	KEPT_REPLY,
	LiveView,
	messageSource,
	project,
	runningActivity,
	type ViewExtras,
	ROUTINE_NOTE,
	withoutRoomNotes,
} from "./live-view.ts";
export { APPROVAL_WAITING, ASKED_OWNER, askedOwner, guardModelReply, reasoningGuard } from "./model-reply.ts";
export {
	splitAttachments,
	splitReplyContext,
	statusOf,
	withAttachments,
	withReplyContext,
	type ReplyContext,
} from "./reply-context.ts";
export { type Reactions, toggleReaction } from "./reactions.ts";
export { decodeEntities } from "./entities.ts";
export {
	continueNote,
	FINISH_CHECK_MAX,
	endsWithQuestion,
	FINISH_CHECK_SYSTEM,
	FINISH_EVENT_START,
	finishCheckInput,
	finishEventText,
	type FinishVerdict,
	parseFinishVerdict,
	worthChecking,
} from "./finish-check.ts";
export {
	githubTitle,
	isRoutineRunText,
	ROUTINE_RUN_ENTRY,
	type RoutineRunData,
	type RoutineRunShown,
	routineRunShown,
	slackTitle,
} from "./routine-runs.ts";
export {
	ACK_AFTER_MS,
	type BeatKind,
	beatPrompt,
	cleanBeat,
	dueBeat,
	GENERAL_ACKS,
	generalAck,
	repeats,
	PLAN_AFTER_MS,
	QUICK_UPDATES_RULE,
} from "./quick-updates.ts";
