import * as copilotkitOpenbot from "./copilotkit-openbot";
import * as duskBot from "./dusk-bot";
import * as grokBot from "./grok-bot";
import * as mausbot from "./mausbot";
import * as openbotRun from "./openbot-run";
import * as rakazo from "./rakazo";
import { DOTS, LINDY, MANUS, MUSE, PERPLEXITY, POKE } from "./hosted-agents";
import { COWORK, HERMES, OPENCLAW } from "./open-agents";
import type { CompetitorSlug, ListingSlug } from "./registry";
import type { AltContent, VsContent } from "./types";

export const COMPARISONS: Record<CompetitorSlug, VsContent> = {
  "grok-bot": grokBot.VS,
  rakazo: rakazo.VS,
  "dusk-bot": duskBot.VS,
  mausbot: mausbot.VS,
  "copilotkit-openbot": copilotkitOpenbot.VS,
  "openbot-run": openbotRun.VS,
};

export const ALT_CONTENT: Record<ListingSlug, AltContent> = {
  "grok-bot": grokBot.ALT,
  rakazo: rakazo.ALT,
  "dusk-bot": duskBot.ALT,
  mausbot: mausbot.ALT,
  "copilotkit-openbot": copilotkitOpenbot.ALT,
  "openbot-run": openbotRun.ALT,
  openclaw: OPENCLAW,
  "hermes-agent": HERMES,
  muse: MUSE,
  "chatgpt-dots": DOTS,
  manus: MANUS,
  lindy: LINDY,
  "claude-cowork": COWORK,
  "perplexity-computer": PERPLEXITY,
  poke: POKE,
};
