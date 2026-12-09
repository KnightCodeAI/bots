// The agent topic: the extension a bot runs as (its tools, abilities text and guards), composed from every other topic.
export { abilitiesText, ALWAYS_ON, BOT_EXTENSION, type BotAgent, botExtensions, choosableTools } from "./agent.ts";
export { fenceOutsideResult, TRUSTED_TOOLS } from "./outside-results.ts";
export { RepeatGuard, REPEAT_LIMIT } from "./repeat-guard.ts";
