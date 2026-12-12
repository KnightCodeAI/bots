import * as copilotkitOpenbot from "./copilotkit-openbot";
import * as duskBot from "./dusk-bot";
import * as grokBot from "./grok-bot";
import * as mausbot from "./mausbot";
import * as openbotRun from "./openbot-run";
import * as rakazo from "./rakazo";
import type { CompetitorSlug } from "./registry";
import type { AltContent, VsContent } from "./types";

export const COMPARISONS: Record<CompetitorSlug, { vs: VsContent; alt: AltContent }> = {
  "grok-bot": { vs: grokBot.VS, alt: grokBot.ALT },
  rakazo: { vs: rakazo.VS, alt: rakazo.ALT },
  "dusk-bot": { vs: duskBot.VS, alt: duskBot.ALT },
  mausbot: { vs: mausbot.VS, alt: mausbot.ALT },
  "copilotkit-openbot": { vs: copilotkitOpenbot.VS, alt: copilotkitOpenbot.ALT },
  "openbot-run": { vs: openbotRun.VS, alt: openbotRun.ALT },
};
