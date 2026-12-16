import type { Scenario } from "../scenario.ts";
import { fingerprint, loadScenario, scenarioIds } from "../scenario-loader.ts";

export { fingerprint, loadScenario };

export const scenarios: Scenario[] = await Promise.all(
	scenarioIds.map(async (id) => (await loadScenario(id))!),
);
